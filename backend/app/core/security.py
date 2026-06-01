import os
import base64
import hashlib
from datetime import datetime, timedelta, timezone
from typing import Any, Union
from jose import jwt
from passlib.context import CryptContext
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes
from app.core.config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# 1. User Authentication Utilities
def verify_password(plain_password: str, hashed_password: str) -> bool:
    # Pre-hash password using SHA-256 to circumvent bcrypt's 72-byte limit safely
    sha256_hash = hashlib.sha256(plain_password.encode("utf-8")).hexdigest()
    return pwd_context.verify(sha256_hash, hashed_password)

def get_password_hash(password: str) -> str:
    # Pre-hash password using SHA-256 to circumvent bcrypt's 72-byte limit safely
    sha256_hash = hashlib.sha256(password.encode("utf-8")).hexdigest()
    return pwd_context.hash(sha256_hash)

def create_access_token(subject: Union[str, Any], expires_delta: timedelta = None) -> str:
    if expires_delta:
        expire_dt = datetime.now(timezone.utc) + expires_delta
    else:
        expire_dt = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    expire = int(expire_dt.timestamp())
    to_encode = {"exp": expire, "sub": str(subject), "type": "access"}
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def create_refresh_token(subject: Union[str, Any], expires_delta: timedelta = None) -> str:
    if expires_delta:
        expire_dt = datetime.now(timezone.utc) + expires_delta
    else:
        expire_dt = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    
    expire = int(expire_dt.timestamp())
    to_encode = {"exp": expire, "sub": str(subject), "type": "refresh"}
    encoded_jwt = jwt.encode(to_encode, settings.REFRESH_SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

# 2. Secure Cryptographic Envelope Vault (AES-256-GCM with PBKDF2 KDF)
def _derive_key(salt: bytes) -> bytes:
    # Derives a 32-byte key from our master pepper config key and a unique salt
    master_bytes = bytes.fromhex(settings.MASTER_ENCRYPTION_KEY)
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100_000
    )
    return kdf.derive(master_bytes)

def encrypt_credential(plaintext: str) -> dict:
    """
    Encrypts a plaintext value using AES-256-GCM with envelope key derivation.
    Returns the base64-encoded encrypted payload, salt, and IV parameters.
    """
    salt = os.urandom(16)
    iv = os.urandom(12)
    key = _derive_key(salt)
    
    aesgcm = AESGCM(key)
    ciphertext = aesgcm.encrypt(iv, plaintext.encode('utf-8'), None)
    
    return {
        "ciphertext": base64.b64encode(ciphertext).decode('utf-8'),
        "salt": base64.b64encode(salt).decode('utf-8'),
        "iv": base64.b64encode(iv).decode('utf-8')
    }

def decrypt_credential(ciphertext_b64: str, salt_b64: str, iv_b64: str) -> str:
    """
    Decrypts a base64-encoded ciphertext using AES-256-GCM envelope parameters.
    """
    salt = base64.b64decode(salt_b64.encode('utf-8'))
    iv = base64.b64decode(iv_b64.encode('utf-8'))
    ciphertext = base64.b64decode(ciphertext_b64.encode('utf-8'))
    
    key = _derive_key(salt)
    aesgcm = AESGCM(key)
    
    decrypted_bytes = aesgcm.decrypt(iv, ciphertext, None)
    return decrypted_bytes.decode('utf-8')
