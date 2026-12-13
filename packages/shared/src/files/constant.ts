export const DEFAULT_MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export const PRVW_PREFIX = "_prvw_";

export const FILE_PURPOSES = ["avatar", "cover", "article", "comment"] as const;
export type FilePurpose = typeof FILE_PURPOSES[number];

export const FILE_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
export type FileMime = typeof FILE_MIMES[number];

export const FILE_LIMITS: Record<FilePurpose, {
    maxWidth?: number;
    maxHeight?: number;
    maxSize: number;
    allowedMimes: FileMime[];
    genPrvw: boolean;
}> = {
    avatar: {
        maxSize: 4 * 1024 * 1024,
        allowedMimes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
        genPrvw: true,
    },
    cover: {
        maxSize: 5 * 1024 * 1024,
        allowedMimes: ["image/jpeg", "image/png", "image/webp"],
        genPrvw: true,
    },
    article: {
        maxSize: 10 * 1024 * 1024,
        allowedMimes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
        genPrvw: true,
    },
    comment: {
        maxSize: 10 * 1024 * 1024,
        allowedMimes: ["image/jpeg", "image/png", "image/webp", "image/gif"],
        genPrvw: false,
    },
};

export const PRVW_OPTS: Record<FilePurpose, {
    width: number;
    height?: number;
    fit: "cover" | "contain" | "inside" | "outside";
    format: "webp" | "jpeg" | "png";
    quality: number;
    thresholdWidth: number;   // 0：不参与判断
    thresholdHeight: number;  // 0：不参与判断
}> = {
    avatar: {
        width: 128, height: 128, fit: "cover", format: "webp", quality: 80,
        thresholdWidth: 128, thresholdHeight: 128,
    },
    cover: {
        width: 640, fit: "inside", format: "webp", quality: 80,
        thresholdWidth: 640, thresholdHeight: 0,
    },
    article: {
        width: 400, fit: "inside", format: "webp", quality: 80,
        thresholdWidth: 400, thresholdHeight: 400,
    },
    comment: {
        width: 400, fit: "inside", format: "webp", quality: 80,
        thresholdWidth: 400, thresholdHeight: 400,
    },
};
