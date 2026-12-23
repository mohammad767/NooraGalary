// Dynamic import failures are cached by React.lazy and may also be cached
// by the browser module loader. A fresh document is the reliable recovery.
export class GalleryEngineLoadError extends Error {
  constructor(cause: unknown) {
    super('Unable to download the 3D engine.', { cause })
    this.name = 'GalleryEngineLoadError'
  }
}

export async function loadGalleryEngine<T>(importer: () => Promise<T>): Promise<T> {
  try {
    return await importer()
  } catch (cause) {
    throw new GalleryEngineLoadError(cause)
  }
}
