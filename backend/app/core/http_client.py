import httpx

class HttpClient:
    _client: httpx.AsyncClient = None

    @classmethod
    def get_client(cls) -> httpx.AsyncClient:
        if cls._client is None or cls._client.is_closed:
            # Set high connection limits and standard timeouts to support concurrent pooled traffic
            limits = httpx.Limits(max_keepalive_connections=30, max_connections=100)
            cls._client = httpx.AsyncClient(limits=limits, timeout=10.0)
        return cls._client

    @classmethod
    async def close(cls):
        if cls._client is not None and not cls._client.is_closed:
            await cls._client.aclose()
            cls._client = None
