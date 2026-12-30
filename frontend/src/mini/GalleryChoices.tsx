import { studioOrigin } from '../services/catalog/provider'
import { useEffect, useState } from 'react'
import { galleries, visitLink } from './samples'
import './choices.css'

function Share({ href, title }: { href: string; title: string }) {
  const [notice, setNotice] = useState('')
  const url = new URL(href, location.href).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setNotice('پیوند کپی شد')
    } catch {
      setNotice(url)
    }
  }
  return (
    <>
      <button type="button" aria-label={'کپی پیوند ' + title} onClick={copy}>
        کپی پیوند
      </button>
      {notice && <output dir="ltr">{notice}</output>}
    </>
  )
}

export default function GalleryChoices() {
  useEffect(() => {
    if (location.hash === '#galleries') document.getElementById('galleries')?.scrollIntoView()
  }, [])
  return (
    <section
      id="galleries"
      className="gallery-choices"
      dir="rtl"
      lang="fa"
      aria-labelledby="gallery-options"
    >
      <h2 id="gallery-options">انتخاب گالری</h2>
      <p>بازدید از همهٔ گالری‌ها رایگان است.</p>
      <div>
        {Object.entries(galleries).map(([id, title]) => {
          const main = id === 'main'
          const href = visitLink(id)
          return (
            <article key={id} data-gallery={id}>
              <img src={'/previews/' + id + '.jpg'} width="480" height="320" alt={title} />
              <h3 dir="ltr">{title}</h3>
              <p>{main ? 'گالری مرجع · ۶ اتاق و ۲۴ اثر' : '۱ اتاق و ۵ اثر'}</p>
              <div>
                <a href={href} aria-label={'بازدید ' + title}>
                  بازدید ↗
                </a>
                <Share title={title} href={href} />
              </div>
              {!main && (
                <a
                  className="rent-link"
                  href={studioOrigin(import.meta.env, location.origin) + '/?rent=' + id}
                >
                  درخواست اجاره
                </a>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
