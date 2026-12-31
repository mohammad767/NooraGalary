/* global requestAnimationFrame */
// Allow the camera and hit test to settle without moving a pointer-locked mouse.
export async function doubleClickWork(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
      ),
  )
  for (let i = 0; i < 2; i++) {
    await page.mouse.down()
    await page.mouse.up()
  }
}
