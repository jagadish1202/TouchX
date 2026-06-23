import httpx
import socket
import logging

logger = logging.getLogger("app.core.http_client")

# Auto-detect IPv6 availability at module load time
_IPV6_AVAILABLE = False
_original_getaddrinfo = socket.getaddrinfo

def _test_ipv6() -> bool:
    """Test if this machine can actually make IPv6 connections."""
    try:
        sock = socket.socket(socket.AF_INET6, socket.SOCK_STREAM)
        sock.settimeout(3)
        # Try connecting to a known IPv6 address (Google DNS)
        sock.connect(("2001:4860:4860::8888", 53))
        sock.close()
        return True
    except (socket.error, OSError):
        return False

_IPV6_AVAILABLE = _test_ipv6()
logger.info(f"[HTTP_CLIENT] IPv6 connectivity available: {_IPV6_AVAILABLE}")
print(f"[HTTP_CLIENT] IPv6 connectivity available: {_IPV6_AVAILABLE}")

def custom_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    if host is None:
        return _original_getaddrinfo(host, port, family, type, proto, flags)

    if isinstance(host, bytes):
        try:
            host = host.decode("utf-8")
        except Exception:
            pass

    # Force IPv4 for Zerodha Kite domains to prevent dual-stack opening handshake timeouts
    if host in ("ws.kite.trade", "api.kite.trade", "kite.trade"):
        return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)

    # Force IPv4 or IPv6 for broker domains based on PREFER_IPV4_BROKERS config
    prefer_ipv4 = True
    try:
        from app.core.config import settings
        prefer_ipv4 = getattr(settings, "PREFER_IPV4_BROKERS", True)
    except Exception:
        pass

    broker_domains = (
        "dhan.co",
        "kite.trade",
        "upstox.com",
        "angelone.in",
        "angelbroking.com",
        "aliceblueonline.com",
        "fyers.in"
    )

    if any(domain in host for domain in broker_domains):
        if prefer_ipv4:
            return _original_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)
        elif host in ("api.dhan.co", "api-feed.dhan.co") and _IPV6_AVAILABLE:
            try:
                return _original_getaddrinfo(host, port, socket.AF_INET6, type, proto, flags)
            except socket.gaierror:
                logger.warning(f"[HTTP_CLIENT] IPv6 DNS resolution failed for {host}, falling back to IPv4")
            
    return _original_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = custom_getaddrinfo


import contextvars
from contextlib import contextmanager
from typing import Optional

bind_ip_context: contextvars.ContextVar[Optional[str]] = contextvars.ContextVar("bind_ip", default=None)

@contextmanager
def bind_outgoing_ip(ip: Optional[str]):
    token = bind_ip_context.set(ip)
    try:
        yield
    finally:
        bind_ip_context.reset(token)


class FallbackAsyncClient:
    def __init__(self, client_ipv6: httpx.AsyncClient, client_ipv4: httpx.AsyncClient, use_ipv6: bool, bind_ip: Optional[str] = None):
        self.client_ipv6 = client_ipv6
        self.client_ipv4 = client_ipv4
        self.use_ipv6 = use_ipv6
        self.bind_ip = bind_ip

    async def get(self, url, *args, **kwargs):
        return await self._request("GET", url, *args, **kwargs)

    async def post(self, url, *args, **kwargs):
        return await self._request("POST", url, *args, **kwargs)

    async def delete(self, url, *args, **kwargs):
        return await self._request("DELETE", url, *args, **kwargs)

    async def put(self, url, *args, **kwargs):
        return await self._request("PUT", url, *args, **kwargs)

    async def patch(self, url, *args, **kwargs):
        return await self._request("PATCH", url, *args, **kwargs)

    async def _request(self, method, url, *args, **kwargs):
        logger.info(f"[HTTP_CLIENT] HTTP Request -> {method} {url}")
        logger.info(f"[HTTP_CLIENT] Using bind_ip -> {self.bind_ip}")
        print(f"[HTTP_CLIENT] HTTP Request -> {method} {url}")
        print(f"[HTTP_CLIENT] Using bind_ip -> {self.bind_ip}")

        if self.use_ipv6:
            try:
                # Attempt using IPv6 client
                return await self.client_ipv6.request(method, url, *args, **kwargs)
            except (httpx.ConnectError, httpx.ConnectTimeout, httpx.NetworkError, socket.error) as e:
                logger.warning(f"[HTTP_CLIENT] IPv6 request failed for {url}: {e}. Retrying with IPv4 fallback.")
                print(f"[HTTP_CLIENT] IPv6 request failed for {url}: {e}. Retrying with IPv4 fallback.")
                # Fall back to IPv4

        if self.bind_ip:
            try:
                return await self.client_ipv4.request(method, url, *args, **kwargs)
            except (httpx.ConnectError, httpx.ConnectTimeout, httpx.NetworkError, OSError, socket.error) as e:
                logger.error(f"[HTTP_CLIENT] Request failed with bound IP {self.bind_ip}: {e}. Falling back to unbound client.")
                print(f"[HTTP_CLIENT] Request failed with bound IP {self.bind_ip}: {e}. Falling back to unbound client.")
                # Fallback to unbound client
                unbound_client = HttpClient.get_client(force_ipv6=False, bind_ip="")
                return await unbound_client.client_ipv4.request(method, url, *args, **kwargs)
        else:
            return await self.client_ipv4.request(method, url, *args, **kwargs)


    async def __aenter__(self):
        return self

    async def __aexit__(self, exc_type, exc_val, exc_tb):
        pass

    def __getattr__(self, name):
        # Forward any other attribute access to the appropriate client
        active_client = self.client_ipv6 if self.use_ipv6 else self.client_ipv4
        return getattr(active_client, name)


class HttpClient:
    _clients = {}  # {bind_ip: client}
    _clients_ipv6 = {}  # {bind_ip: client}
    _loop = None
    _ip_mapping = {}  # {input_ip: resolved_local_private_ip}
    _mapping_initialized = False

    @classmethod
    async def initialize_ip_mapping(cls):
        """
        Discover local private IPv4 interfaces and mapping to their public egress IPs.
        This resolves the issue where a public whitelisted IP (e.g. 3.110.2.149) is specified
        as bind_ip but the host cannot bind to a public IP directly (requiring binding to 172.31.0.50).
        """
        import subprocess
        import re
        import httpx
        import socket
        import asyncio

        if cls._mapping_initialized:
            return

        logger.info("[HTTP_CLIENT] Initializing IP mapping discovery...")
        print("[HTTP_CLIENT] Initializing IP mapping discovery...")

        # 1. Get all local IPv4 interfaces
        local_ips = set()
        
        # Method A: socket.gethostbyname_ex
        try:
            hostname = socket.gethostname()
            _, _, ip_list = socket.gethostbyname_ex(hostname)
            for ip in ip_list:
                if not ip.startswith("127."):
                    local_ips.add(ip)
        except Exception as e:
            logger.debug(f"[HTTP_CLIENT] socket.gethostbyname_ex failed: {e}")

        # Method B: ip addr show (Linux standard)
        try:
            out = subprocess.check_output(["ip", "-o", "addr", "show"], text=True, timeout=2.0)
            for line in out.splitlines():
                match = re.search(r'inet\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', line)
                if match:
                    ip = match.group(1)
                    if not ip.startswith("127."):
                        local_ips.add(ip)
        except Exception as e:
            logger.debug(f"[HTTP_CLIENT] 'ip' command fallback failed: {e}")

        local_ips = list(local_ips)
        logger.info(f"[HTTP_CLIENT] Discovered local private IPs: {local_ips}")
        print(f"[HTTP_CLIENT] Discovered local private IPs: {local_ips}")

        # 2. Concurrently check public IP for each local IP
        async def check_ip(local_ip: str):
            # Try a couple of services to be robust
            for url in ["https://api.ipify.org?format=json", "https://ifconfig.me/all.json", "https://icanhazip.com"]:
                try:
                    transport = httpx.AsyncHTTPTransport(local_address=local_ip)
                    async with httpx.AsyncClient(transport=transport, timeout=3.0) as client:
                        resp = await client.get(url)
                        if resp.status_code == 200:
                            if "ipify" in url:
                                pub_ip = resp.json().get("ip")
                            elif "ifconfig" in url:
                                pub_ip = resp.json().get("ip_addr")
                            else:
                                pub_ip = resp.text.strip()
                            
                            # Validate IP format
                            if pub_ip and re.match(r'^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$', pub_ip):
                                return local_ip, pub_ip
                except Exception as e:
                    logger.debug(f"[HTTP_CLIENT] IP check failed for {local_ip} via {url}: {e}")
            return local_ip, None

        if local_ips:
            results = await asyncio.gather(*(check_ip(ip) for ip in local_ips), return_exceptions=True)
            for res in results:
                if isinstance(res, tuple) and len(res) == 2:
                    local_ip, public_ip = res
                    if public_ip:
                        cls._ip_mapping[public_ip] = local_ip
                        cls._ip_mapping[local_ip] = local_ip
                        logger.info(f"[HTTP_CLIENT] Mapped public IP {public_ip} to local private IP {local_ip}")
                        print(f"[HTTP_CLIENT] Mapped public IP {public_ip} to local private IP {local_ip}")

        cls._mapping_initialized = True
        logger.info(f"[HTTP_CLIENT] IP mapping initialization completed. Map: {cls._ip_mapping}")
        print(f"[HTTP_CLIENT] IP mapping initialization completed. Map: {cls._ip_mapping}")

    @classmethod
    def get_client(cls, force_ipv6: bool = False, bind_ip: str = None):
        global _IPV6_AVAILABLE
        import asyncio
        try:
            current_loop = asyncio.get_running_loop()
        except RuntimeError:
            current_loop = None

        if bind_ip is None:
            bind_ip = bind_ip_context.get()

        # Resolve public/private IP to the mapped local private IP
        resolved_bind_ip = bind_ip
        if bind_ip and cls._ip_mapping:
            resolved_bind_ip = cls._ip_mapping.get(bind_ip, bind_ip)
            if resolved_bind_ip != bind_ip:
                logger.info(f"[HTTP_CLIENT] Translating bind_ip {bind_ip} to local private IP {resolved_bind_ip}")
                print(f"[HTTP_CLIENT] Translating bind_ip {bind_ip} to local private IP {resolved_bind_ip}")

        logger.info(f"[HTTP_CLIENT] Requested bind_ip = {bind_ip}")
        logger.info(f"[HTTP_CLIENT] Resolved bind_ip = {resolved_bind_ip}")
        print(f"[HTTP_CLIENT] Requested bind_ip = {bind_ip}")
        print(f"[HTTP_CLIENT] Resolved bind_ip = {resolved_bind_ip}")

        if cls._loop != current_loop:
            # Loop has changed, close old clients and clear cache
            cls._clients.clear()
            cls._clients_ipv6.clear()
            cls._loop = current_loop

        use_ipv6 = force_ipv6 and _IPV6_AVAILABLE

        # Ensure client for this bind_ip is initialized
        client = cls._clients.get(resolved_bind_ip)
        if client is None or client.is_closed:
            limits = httpx.Limits(max_keepalive_connections=30, max_connections=100)
            if resolved_bind_ip:
                try:
                    transport = httpx.AsyncHTTPTransport(local_address=resolved_bind_ip, limits=limits)
                    client = httpx.AsyncClient(transport=transport, timeout=10.0)
                except Exception as e:
                    logger.warning(f"[HTTP_CLIENT] Failed to bind client to local IP {resolved_bind_ip}, falling back to default: {e}")
                    client = httpx.AsyncClient(limits=limits, timeout=10.0)
            else:
                client = httpx.AsyncClient(limits=limits, timeout=10.0)
            cls._clients[resolved_bind_ip] = client

        client_ipv6 = None
        if use_ipv6:
            client_ipv6 = cls._clients_ipv6.get(resolved_bind_ip)
            if client_ipv6 is None or client_ipv6.is_closed:
                limits = httpx.Limits(max_keepalive_connections=30, max_connections=100)
                try:
                    local_ipv6 = resolved_bind_ip if (resolved_bind_ip and ":" in resolved_bind_ip) else "::"
                    transport = httpx.AsyncHTTPTransport(local_address=local_ipv6, limits=limits)
                    client_ipv6 = httpx.AsyncClient(transport=transport, timeout=10.0)
                    cls._clients_ipv6[resolved_bind_ip] = client_ipv6
                except Exception as e:
                    logger.warning(f"[HTTP_CLIENT] Failed to initialize IPv6 client, falling back to IPv4: {e}")
                    _IPV6_AVAILABLE = False
                    use_ipv6 = False
                    client_ipv6 = None

        return FallbackAsyncClient(client_ipv6, client, use_ipv6, bind_ip=resolved_bind_ip)


    @classmethod
    async def close(cls):
        for client in list(cls._clients.values()):
            if client is not None and not client.is_closed:
                await client.aclose()
        cls._clients.clear()

        for client_ipv6 in list(cls._clients_ipv6.values()):
            if client_ipv6 is not None and not client_ipv6.is_closed:
                await client_ipv6.aclose()
        cls._clients_ipv6.clear()


