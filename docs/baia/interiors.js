// Cada pintura horizontal contém três vistas da mesma rua. Em retrato preservamos
// o atlas quadrado, onde a composição deixa mais espaço acima e abaixo.
const panoramas = ['home', 'books', 'marina', 'council', 'harbor', 'escritorio', 'casas']
export function roomImage(place) {
  return innerWidth / innerHeight >= 1.45 ? 'rooms-' + panoramas[place.look] + (place.look >= 5 ? '.jpg' : '.png') : 'room.png'
}

// Centro horizontal de cada faixa. A cozinha de casas tem o peso à direita e a janela à esquerda.
const focus = { 'casas:2': 0.58 }
export const roomFocus = (place) => focus[panoramas[place.look] + ':' + place.door] ?? 0.5

export function frameRoom(scene, place) {
  const src = roomImage(place)
  scene.style.backgroundImage = 'url(' + src + ')'
  if (src === 'room.png') {
    const tile = place.room
    scene.style.backgroundSize = '400% 400%'
    scene.style.backgroundPosition =
      ((tile % 4) * 100) / 3 + '% ' + (Math.floor(tile / 4) * 100) / 3 + '%'
    return
  }
  const row = place.door
  scene.style.backgroundSize = '100% 300%'
  scene.style.backgroundPosition = 'center ' + row * 50 + '%'
}
