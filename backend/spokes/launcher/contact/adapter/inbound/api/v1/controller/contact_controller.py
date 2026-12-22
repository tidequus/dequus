from fastapi import APIRouter, HTTPException

from ......domain.model.contact_model import ContactRequest, ContactResponse
from ......use_cases.service.contact_service import (
    ContactConfigError,
    ContactSendError,
    ContactService,
    ContactStoreError,
)

router = APIRouter(prefix="/contact")


@router.post("", response_model=ContactResponse)
def send_contact(request: ContactRequest):
    try:
        return ContactService().send(
            request.reply_email,
            request.message,
            [attachment.model_dump() for attachment in request.attachments],
        )
    except ContactConfigError as error:
        raise HTTPException(status_code=500, detail=str(error)) from error
    except (ContactSendError, ContactStoreError) as error:
        raise HTTPException(status_code=502, detail=str(error)) from error
