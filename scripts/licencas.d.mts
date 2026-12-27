export interface Package { name: string; version: string; licence: string; by: string[]; text: number; url: string; /** Chega ao navegador; os outros só correm no servidor. */ site: boolean }
export function licences(): { texts: string[]; list: Package[] };

export function fullNotices(): {name:string;version:string;license:string;files:string[];missing:boolean;content:string}[];
export function noticesText(): string;
