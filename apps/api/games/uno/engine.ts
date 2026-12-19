export type UnoColor = 'red' | 'blue' | 'green' | 'yellow'
export type UnoCardColor = UnoColor | 'wild'

export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4'

export interface UnoCard {
  id: string
  color: UnoCardColor
  value: UnoCardValue
}

export interface UnoRules {
  stackDraw2OnDraw2: boolean // +2 sur +2
  stackDraw2OnDraw4: boolean // +2 sur +4
  stackDraw4OnDraw4: boolean // +4 sur +4
  stackDraw4OnDraw2: boolean // +4 sur +2
  jumpIn: boolean // À la volée (jouer hors tour si carte identique)
  playDuplicates: boolean // Poser des doublons en une fois
  drawUntilPlayable: boolean // Piocher jusqu'à avoir une carte jouable
  sevenZeroSwap: boolean // 7 = échange de main, 0 = rotation des mains
  allowUnoCounter: boolean // Contre-UNO (+2 si oubli de dire UNO)
  initialCards: number // Nombre de cartes de départ (5-10)
}

export const DEFAULT_UNO_RULES: UnoRules = {
  stackDraw2OnDraw2: true,
  stackDraw2OnDraw4: false,
  stackDraw4OnDraw4: true,
  stackDraw4OnDraw2: true,
  jumpIn: false,
  playDuplicates: false,
  drawUntilPlayable: false,
  sevenZeroSwap: false,
  allowUnoCounter: true,
  initialCards: 7,
}

const COLORS: UnoColor[] = ['red', 'blue', 'green', 'yellow']
const NUMBER_VALUES: UnoCardValue[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
const ACTION_VALUES: UnoCardValue[] = ['skip', 'reverse', 'draw2']

export function createUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = []
  let seq = 0
  const nextId = () => `uno-${++seq}-${Math.random().toString(36).slice(2, 6)}`

  for (const color of COLORS) {
    deck.push({ id: nextId(), color, value: '0' })
    for (const val of NUMBER_VALUES) {
      deck.push({ id: nextId(), color, value: val })
      deck.push({ id: nextId(), color, value: val })
    }
    for (const act of ACTION_VALUES) {
      deck.push({ id: nextId(), color, value: act })
      deck.push({ id: nextId(), color, value: act })
    }
  }

  for (let i = 0; i < 4; i++) {
    deck.push({ id: nextId(), color: 'wild', value: 'wild' })
    deck.push({ id: nextId(), color: 'wild', value: 'wild4' })
  }

  return shuffleDeck(deck)
}

export function shuffleDeck<T>(items: T[]): T[] {
  const arr = [...items]
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]!
    arr[i] = arr[j]!
    arr[j] = tmp
  }
  return arr
}

export function isCardPlayable(
  card: UnoCard,
  topCard: UnoCard,
  activeColor: UnoColor,
  pendingDrawCount: number,
  rules: UnoRules
): boolean {
  // If there is an active draw penalty (+2 or +4 stack), only allowed stacking cards can be played
  if (pendingDrawCount > 0) {
    if (topCard.value === 'draw2') {
      if (card.value === 'draw2' && rules.stackDraw2OnDraw2) return true
      if (card.value === 'wild4' && rules.stackDraw4OnDraw2) return true
      return false
    }
    if (topCard.value === 'wild4') {
      if (card.value === 'wild4' && rules.stackDraw4OnDraw4) return true
      if (card.value === 'draw2' && rules.stackDraw2OnDraw4) return true
      return false
    }
    return false
  }

  if (card.color === 'wild') return true
  if (card.color === activeColor) return true
  if (card.value === topCard.value) return true
  return false
}

export function isExactJumpInMatch(card: UnoCard, topCard: UnoCard): boolean {
  return card.color === topCard.color && card.value === topCard.value
}
