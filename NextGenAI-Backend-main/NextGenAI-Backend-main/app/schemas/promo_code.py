from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, field_validator, ValidationInfo
from uuid import UUID


class PromoCodeCreate(BaseModel):
    code: str = Field(..., min_length=1, max_length=64)
    credit_amount: int = Field(..., gt=0, description="Number of credits granted")
    max_uses: Optional[int] = Field(None, gt=0, description="Total redemptions allowed")
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    description: Optional[str] = None

    @field_validator("code")
    @classmethod
    def uppercase_code(cls, v: str) -> str:
        return v.strip().upper()

    @field_validator("expires_at")
    @classmethod
    def check_expiry(cls, v: Optional[datetime], info: ValidationInfo) -> Optional[datetime]:
        starts_at = info.data.get("starts_at")
        if v and starts_at and v < starts_at:
            raise ValueError("expires_at must be equal or after starts_at")
        return v


class PromoCodeUpdate(BaseModel):
    credit_amount: Optional[int] = Field(None, gt=0)
    max_uses: Optional[int] = Field(None, gt=0)
    starts_at: Optional[datetime] = None
    expires_at: Optional[datetime] = None
    is_active: Optional[bool] = None
    description: Optional[str] = None

    @field_validator("expires_at")
    @classmethod
    def update_expiry(cls, v: Optional[datetime], info: ValidationInfo) -> Optional[datetime]:
        starts_at = info.data.get("starts_at")
        if v and starts_at and v < starts_at:
            raise ValueError("expires_at must be equal or after starts_at")
        return v


class PromoCodeResponse(BaseModel):
    id: UUID
    code: str
    credit_amount: int
    max_uses: Optional[int]
    current_uses: int
    starts_at: Optional[datetime]
    expires_at: Optional[datetime]
    is_active: bool
    description: Optional[str]
    created_by: Optional[UUID]
    created_at: datetime

    class Config:
        from_attributes = True


class PromoCodeUsage(BaseModel):
    promo_code_id: UUID
    user_id: UUID
    usage_limit: int
    usage_count: int
    redeemed_at: datetime
    expires_at: Optional[datetime]

    class Config:
        from_attributes = True
