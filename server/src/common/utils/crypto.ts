import bcrypt from "bcrypt";

const SALT_ROUNDS = 10;

export async function hashText(plain: string) {
    return bcrypt.hash(plain, SALT_ROUNDS);
}

export async function verifyText(plain: string, hash: string) {
    return bcrypt.compare(plain, hash);
}
