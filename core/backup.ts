/** Só metadados. O ficheiro cifrado nunca passa para a API ou para o navegador. */
export interface BackupInfo { id: string; created: number; bytes: number }
export interface BackupCheck extends BackupInfo { rows: number; tables: number; checked: number; scope: 'base-de-dados-sem-media-nem-sessoes' }
export interface BackupPort { list(): Promise<BackupInfo[]>; create(): Promise<BackupInfo>; verify(id:string): Promise<BackupCheck> }
