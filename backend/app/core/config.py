from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import EmailStr, field_validator
from typing import Optional, List, Union

class Settings(BaseSettings):
    PROJECT_NAME: str = "TouchX Centralized Executor"
    API_V1_STR: str = "/api/v1"
    
    # CORS Configurations
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "https://touchxtrade.com",
        "https://www.touchxtrade.com"
    ]
    
    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> Union[List[str], str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",")]
        return v
    
    # Security Configurations
    SECRET_KEY: str = "supersecretdevelopmentkeythatsshouldbechangedinproduction1234!"
    REFRESH_SECRET_KEY: str = "supersecretrefreshkeythatsshouldbechangedinproduction1234!"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # AES Cryptographic envelope key (must be exactly 32 bytes when decoded / hex)
    MASTER_ENCRYPTION_KEY: str = "4153444647484a4b4c4d4e4f505152535455565758595a5b5c5d5e5f60616263"
    
    # Connection Properties
    DATABASE_URL: str
    REDIS_URL: str = "redis://localhost:6379/0"
    KAFKA_BROKER_URL: Optional[str] = "localhost:9092"
    
    # Stock Broker API Credentials
    ZERODHA_API_KEY: Optional[str] = None
    ZERODHA_API_SECRET: Optional[str] = None
    
    UPSTOX_API_KEY: Optional[str] = None
    UPSTOX_API_SECRET: Optional[str] = None
    
    DHAN_API_KEY: Optional[str] = None
    DHAN_API_SECRET: Optional[str] = None
    PREFER_IPV4_BROKERS: bool = True

    # AWS & CloudWatch Configuration
    AWS_ACCESS_KEY_ID: Optional[str] = None
    AWS_SECRET_ACCESS_KEY: Optional[str] = None
    AWS_REGION_NAME: Optional[str] = "ap-south-1"
    ENABLE_CLOUDWATCH: bool = False
    CLOUDWATCH_LOG_GROUP: str = "TouchX-Backend-Logs"
    CLOUDWATCH_LOG_STREAM: str = "TouchX-App"
    CLOUDWATCH_METRIC_NAMESPACE: str = "TouchX"
    ENABLE_PROMETHEUS: bool = False

    # SMTP Configuration for alerts
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USERNAME: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM: Optional[str] = None
    SMTP_TO: Optional[str] = None

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True
    )

settings = Settings()
print(settings.DATABASE_URL)
