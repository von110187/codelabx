from __future__ import annotations
from pydantic import BaseModel


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    confirm_password: str


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    is_admin: bool

    class Config:
        from_attributes = True


class UsernameUpdate(BaseModel):
    username: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordValidateRequest(BaseModel):
    token: str


class ResetPasswordRequest(BaseModel):
    token:            str
    password:         str
    confirm_password: str