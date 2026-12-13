import { describe, expect, it } from 'vitest'
import {
  EMPTY_CRITERIA,
  readCriteria,
  readPage,
  readView,
  restrictToOptions,
} from './catalogueParams'

const read = (query: string) => readCriteria(new URLSearchParams(query))

describe('Correctif — robustesse des paramètres d’URL du catalogue', () => {
  it.each(['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'isPrototypeOf'])(
    'ignore la propriété héritée « %s » dans continent et coût',
    (name) => {
      expect(read(`continent=${name}&cout=${name}`)).toEqual(EMPTY_CRITERIA)
    },
  )

  it('ignore les valeurs malformées ou hors liste', () => {
    expect(read('continent=EUROPE&cout=%20high&anglais=b2x&pays=FRA&langue=e1&anglais=B2')).toEqual(
      EMPTY_CRITERIA,
    )
    expect(read('continent=&pays=&langue=&anglais=&cout=')).toEqual(EMPTY_CRITERIA)
  })

  it('tolère un encodage pourcent invalide sans lever d’erreur', () => {
    expect(() => read('q=%E0%A4%A&continent=%ZZ&page=%')).not.toThrow()
    expect(read('continent=%ZZ').continent).toBeNull()
    expect(readPage(new URLSearchParams('page=%'))).toBe(1)
  })

  it('n’accepte qu’un numéro de page entier, positif et raisonnable', () => {
    for (const value of [
      '0',
      '-3',
      '1.5',
      'abc',
      '1e3',
      '0x10',
      ' 2',
      'Infinity',
      'NaN',
      '99999999999999999999',
      '10001',
    ]) {
      expect(readPage(new URLSearchParams(`page=${encodeURIComponent(value)}`))).toBe(1)
    }
    expect(readPage(new URLSearchParams('page=7'))).toBe(7)
    expect(readPage(new URLSearchParams('page=10000'))).toBe(10000)
  })

  it('borne la longueur de la recherche et normalise la casse des codes valides', () => {
    expect(read(`q=${'a'.repeat(500)}`).search).toHaveLength(100)
    expect(read('pays=jp&langue=EN&anglais=c1')).toMatchObject({
      countryCode: 'JP',
      language: 'en',
      englishLevelMax: 'C1',
    })
  })

  it('ne retient que la vue « carte » exacte', () => {
    for (const value of ['constructor', 'CARTE', 'map', '']) {
      expect(readView(new URLSearchParams(`vue=${value}`))).toBe('list')
    }
    expect(readView(new URLSearchParams('vue=carte'))).toBe('map')
  })

  it('retire les codes inconnus une fois les listes de l’API connues', () => {
    const options = {
      continents: ['asia' as const],
      countries: [{ code: 'JP', name: 'Japon', continent: 'asia' as const }],
      languages: ['ja', 'en'],
    }
    const criteria = { ...EMPTY_CRITERIA, countryCode: 'ZZ', language: 'zz', search: 'x' }
    expect(restrictToOptions(criteria, options)).toEqual({ ...EMPTY_CRITERIA, search: 'x' })
    const known = { ...EMPTY_CRITERIA, countryCode: 'JP', language: 'ja' }
    expect(restrictToOptions(known, options)).toBe(known)
    // Listes indisponibles : le contrôle de format reste le seul possible.
    expect(restrictToOptions(criteria, null)).toBe(criteria)
  })
})
