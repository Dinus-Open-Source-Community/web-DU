export const MATERIALIZE_FILE_ERROR_MESSAGE =
  'File tidak dapat dibaca dari penyimpanan cloud. Unduh file ke perangkat, lalu pilih ulang.'

/**
 * Chrome Android gagal mengunggah file yang dipilih langsung dari penyedia
 * cloud (Google Drive, OneDrive, dsb.) dengan net::ERR_UPLOAD_FILE_CHANGED.
 * Membaca isi file lalu membuat objek File baru memutus ketergantungan ke
 * content URI cloud tersebut. Lihat https://issues.chromium.org/issues/40123366.
 */
export async function materializeFile(file: File): Promise<File> {
  try {
    const buffer = await file.arrayBuffer()
    return new File([buffer], file.name, {
      type: file.type,
      lastModified: file.lastModified,
    })
  } catch {
    throw new Error(MATERIALIZE_FILE_ERROR_MESSAGE)
  }
}
