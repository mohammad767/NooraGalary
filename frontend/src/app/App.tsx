import GalleryCanvas from '../scenes/GalleryCanvas'
import './App.css'

function App() {
  return (
    <main className="app">
      <GalleryCanvas />

      <header className="app__header">
        <p className="app__eyebrow">VIRTUAL ART GALLERY</p>

        <h1>NooraGalary</h1>

        <p className="app__description">
          An immersive digital space for exploring and experiencing art.
        </p>
      </header>

      <div className="app__status">3D Foundation</div>
    </main>
  )
}

export default App
