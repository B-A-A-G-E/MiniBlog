export function requireEnv(name: string): string {
    const v = process.env[name];
    if (!v) throw new Error(`missing required env: ${name}`);
    return v;
}

export function requireEnvInt(name: string): number {
    const v = parseInt(requireEnv(name));
    if (!Number.isInteger(v)) throw new Error(`invalid type "int" of env ${name}`);
    return v;
}
