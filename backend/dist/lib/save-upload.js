"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveUploadFilePath = resolveUploadFilePath;
exports.sanitizeOriginalName = sanitizeOriginalName;
exports.saveMultipartToQuoteDir = saveMultipartToQuoteDir;
const crypto_1 = require("crypto");
const fs_1 = require("fs");
const promises_1 = require("fs/promises");
const path_1 = __importDefault(require("path"));
const promises_2 = require("stream/promises");
const env_1 = require("../config/env");
/** Resolve caminho seguro no disco a partir de storagePath relativo (posix). */
function resolveUploadFilePath(relativePosix) {
    const parts = relativePosix
        .replace(/^[\\/]+/, "")
        .split("/")
        .filter(Boolean);
    if (parts.some((p) => p === "..")) {
        throw new Error("path_traversal");
    }
    const full = path_1.default.resolve(env_1.env.UPLOAD_ROOT, ...parts);
    const root = path_1.default.resolve(env_1.env.UPLOAD_ROOT);
    if (!full.startsWith(root + path_1.default.sep)) {
        throw new Error("path_traversal");
    }
    return full;
}
function sanitizeOriginalName(name) {
    const base = path_1.default.basename(name || "file").replace(/[^a-zA-Z0-9._\-\s]/g, "_").trim();
    return base.slice(0, 120) || "file";
}
async function saveMultipartToQuoteDir(quoteId, file) {
    const now = new Date();
    const year = String(now.getFullYear());
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const safeOriginal = sanitizeOriginalName(file.filename);
    const unique = (0, crypto_1.randomUUID)();
    const destName = `${unique}_${safeOriginal}`;
    const dir = path_1.default.join(env_1.env.UPLOAD_ROOT, year, month, quoteId);
    await (0, promises_1.mkdir)(dir, { recursive: true });
    const absPath = path_1.default.join(dir, destName);
    const relativePath = path_1.default.posix.join(year, month, quoteId, destName);
    await (0, promises_2.pipeline)(file.file, (0, fs_1.createWriteStream)(absPath));
    const st = await (0, promises_1.stat)(absPath);
    return {
        relativePath,
        fileName: safeOriginal,
        mimeType: file.mimetype || "application/octet-stream",
        sizeBytes: BigInt(st.size),
    };
}
