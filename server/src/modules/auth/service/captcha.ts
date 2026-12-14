import { createCaptcha, verifyCode } from "capcode";

import { authCode } from "@Blog/shared/errors/code.js";

import { CAPTCHA_SECRET } from "@/common/constant.js";
import { AppError } from "@/common/error.js";

import type { CaptchaResp } from "@Blog/shared/auth/schema.js";

class CaptchaError extends AppError {
    constructor(message = "图形验证码错误") {
        super(authCode.CAPTCHA_INVALID, message, 400);
        this.name = "CaptchaError";
    }
}

// <img :src="captchaImage" alt="Verify Code" />
export function generateCaptcha(): CaptchaResp {
    const { id, image } = createCaptcha({
        secret: CAPTCHA_SECRET,
        format: "svg"
    });

    return { id, image: image?.dataUrl };
}

export function verifyCaptcha(capId: string, capCode: string) {
    if (!verifyCode(capId, capCode, {
        secret: CAPTCHA_SECRET,
        maxAge: 300,
    })) throw new CaptchaError();
}
