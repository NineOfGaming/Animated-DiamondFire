// Migrated from animated-java-df/src/systems/df/baseTemplates.ts (AGPL-3.0-or-later).
import type { DFFunctionIconDefinition } from './functionIcon';

export type DFBaseTemplateCategory =
  | 'core'
  | 'helpers'
  | 'variants'
  | 'locators'
  | 'cameras'
  | 'interactions'
  | 'offsets';

export interface DFTemplateLibraryDefinition {
  templateName: string;
  displayName: string;
  description: string;
  functionName: string;
  icon: DFFunctionIconDefinition;
  codetemplateData: string;
  hidden?: boolean;
}

export interface DFHelperTemplateDefinition extends DFTemplateLibraryDefinition {
  category: DFBaseTemplateCategory;
}

export const DF_BASE_HELPER_DEFINITIONS: DFHelperTemplateDefinition[] = [
  {
    templateName: 'RigInitRig',
    displayName: 'Init Rig',
    functionName: 'rig.init.rig',
    category: 'core',
    icon: { model: 'minecraft:diamond', usage: 'setup' },
    description: 'Initializes the specified rig and its animations.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.init.rig","version":2,"code":"H4sIAAAAAAACCu1ZbW/bNhD+KwKHAPHAerHbppvQFUjipA3QFEETbB/iwKDJs0yEIgXy5MYz/N8HSrYjxy9RXOVtyydbEnV87rnnjkdqRLrK8CtHwosRkYKE+TWhk9+Q9FLNCSXMRo6EIyIR4slohNjfGYB10mgS7tDcQvaAEsGQTd8gIRm1jjrf9s/D9zvNt5SbODEaNLpw1Cax1MAt62HIU4cm7mgWQ5uEI7hGy8KLETfK2LBNftltHXw4/KNNKMI1hm1yrCUG32XUJuNLKpEpycOd7vRpm4xp0bpH0omNANUmYfGBkCw2WrTJ3HBlrEdxMeoaJbzZKYwffYnQJnQB3lFz//d3+zfw9rSMGYIIWvkER9JbnINqur3UcT/IXzm08gqwb00a9ec8oakWYJXU2cAxLQ0qsmw4T5hkSv4DLsA+BC4BLnsSRGBlFDAtAokuYBluabSrVwP3cky5STWGDSrFHPVOy14PbAciH0QyHlPilEES7ozpGo0lugOqIDKvGC89QSjBYeL/4zUSShKVWqZI2GPKASUm8W4Vbghw3MrsLgnJiRdHcNwq4GisxdFVHWRRAYiZmjry9j0aFpGQHLvgixQCtE8lPhkihprFkt9Otpu5m7ueuYltYmVUl1pi3cqIZKiW5StnSnXun7QDZhfp9DNuDZjdlqJW10aAI5Q4bjJ+U+3YAETpkC2dYaa0gmGvmtIBWGp1wKxkGt1qo82lxE59Xc2u7HXyGR+dWo93ppy/mErh2B3GCQ4LYC3jV+BVL6QFjiQkJskkN0kJbWy8RjlGozXqfs75Sr7oXZ5HH7Oa9GnqZvDRggP8JAy4QBsM+mwAAdPDIPO/XlpJq5OuBQNQJgE7S7xTsLF0LlfYjL9TKzW2oJtGS/wvqKS5IY49IYKzhPEsqjmQc7jGIItbcAI2kjraBNDbDQF9M/qmGH2RUV/JqI8bgni3cXR6LFU4w3FmUi02AfB+QwB/M6tzn3MAJ+AciyA4w6GCTYDszqdl4bV1ScmVyZeGMllZWcUpUWr/21Wm0NW8lprXUvNaam6npgN8iO5mSTdWSe94d5fXmOfsz0d33Tc2HSnu1dsdWGAIX6XDR4erDGdo7AtCLDWCzYG8INScxWDZQwC2kADDCvB65a5rFOgDb3g23Xaf2/Rm9dlTyvwIPGPBQZ/pKJtzxueRsYeM9xfZW111p6+Ub4amJh9eYZ7TenavyrCt18GtAvsZcE+pY4T4nEWu2p42P865hW4LNNrh9sx16lmvlfZ4qc1JESy3jPxcL/zkZZz+NOHZackqpvaSBLTIOtHquhTw52pVReBZKzFfJl6wEEuvc686fM46LDRZL1iM92sV//eKfNod0Yug/8nH39VcVrYb8Edn2VfZSnvLzGrC+BWLoNLvPyWOOptLG/tDL6Jn2d0r0BH2nx39Oo0XDTdW83xqEr8du515j1N7vMP51UzPtfoCsfctR0sp2IoZ9rezufIJam8atSc+mXpCCc056wXwNcfy8JVLbupvybD+1lwT1pNUoUwUPMuKcndqbEkt4Hq7GGRaYEDWfm2+adRqlS/ld09bq23aiN61gpZ+43L8LwVuqA48JQAA"}'`,
  },
  {
    templateName: 'RigInitRigs',
    displayName: 'Init Rigs',
    functionName: 'rig.init.rigs',
    category: 'core',
    icon: { model: 'minecraft:diamond_block', usage: 'setup' },
    description: 'Initializes all specified rigs and their animations.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.init.rigs","version":2,"code":"H4sIAAAAAAAA/61UTW8aMRD9Kyv3aiFC27T1LYSgIrU9VLkFtDK2d3cUr72yvfko4r93ZoGwlBAlUU/sfPjNmzczrNjSenUbmbhZMdBMbGzGt7+CFa1TaMpQYhLmJFNvs/GLPHcmRPCOiSHfIHQBzrRMcvcCvavJNP81vhafh6OPXPm68c64FMVqzmpwRgVZJKHamHydO1mbOb41DylIrKW89UHM2YfzyeWXq29zxhOG0DFzkLLfUMY5Wy84JGlBieFyF0Yv78MTlbz22lhE7wc0yNo7nXdNI3w/hqWJzM1q6a0m8B2b+wrxMPmI5XQ0/vppvGd54aCWyehssikzBUI8IOyXRRsVJZEVU4Bbk6rg27I66Ie3TptgkRwlrvmrSZVBPh7qBlj7j4mZtDaLjVFQAFIMKGYmnc5SZSDgF1HH8cbB/2G8WCPV1iVxxkEfzCA6KAoTclOWWIqt15xF6xPuFbZ5etsalxvbWzfaHVpCHdGZHhsy0kNCo7FtkJaJFFrDmW+oLbILaSM6tIkqQOfFJz9pS7LZJPaInL1IZGnzJMseE7/DmlIBYoNhwWYx+w5aG0dXpbYp+hF5g/r37va1R+ck3Rab4ZQGgDMc0LhYR+u52w2mMTK97XrvZHhOTfRF5Ts1aZavHs8JuHga770qX+NYn0S+sNbfZz8gpuyykq40sa/21IcrqapjpY70Pnqy1zpIhRtPTPCcFT5BKt1Qt0u3gzw1HIWHl7/93/Ud8zmxOC/2oqzf7OxhM4v1X7X1HH4yBgAA"}'`,
  },
  {
    templateName: 'RigSpawn',
    displayName: 'Spawn',
    functionName: 'rig.spawn',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'setup' },
    description:
      'Spawns an instance of the rig at the specified location.\nAutomatically applies animation "default" at tick 0 after spawning.\nResets the selection and restores your previous selection.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn","version":2,"code":"H4sIAAAAAAAA/+1ZbU8jNxD+K9ZW1fWkVZSDO9quOCRogo4PUHRw1w8XFDnrycbFa29tbyBF+e8de/OygeyGhNdKfIBk/TJ+ZjzzzOzkJugJFV+aIPpxE3AWRMVzEE4+o6CfyxgfqU5wEa6xkE5W4zc3MgRtuJJB1AwLCX4iDBi1dLoDR29ah92Tg/PoU3NrO4xVmikJ0prophOkXEKsad9GcW6sSruSptDBvXBtNcWzYiWUjjrBTzutP35t/94JQotTOHCW0SvZCcYXIbdU8Dhq9qZTOBqWRaMEJ/PHTU8J5tZNhV4NECGKvHPY4dbBbx8P5oftS55SC4y0OE2VZIfcSVw4W/X6uYndIvdkrOaXYAda5clgAVqYSwZaIDi3cBzeG1Si6eiW+oZQSbg0lsoYiOoTOwCieUKo9V9NBjHvc8SNN0otXlXjJVG/28/xihFHTIUYEZplgoPTwRkXwZFOwKBPc2E7gVeBx5ekSfAKQaMuqDCXSePdS5r9KxiwpjAuCIg9bCoZ0YDui//ISOWaZBqGXOVmvuiRDH8xRsC5tNGHkLOo7ORG8n4fdBeSBI8KxuMwMEJZjE1UtjpiM9kFUQpZF384jPHJLV4OzthR5kaGVONDJnJNRRD1qTAQBipzupUGGJhYcz+Ke9pTKXM0HzZBg3MzHPbaro3jaBoiR60SlK1NoKSK+eEHoDl2IhahbG8CBWN6DqR4WA+I55AZNZTgfNwEjskzdHtjWnkGf1HtYnUOT+Y+LxTR3R1SkcNS2ZN1i5KbHlqlblbnd1WbgCGIBiMO44zMMUllndhdDWyvSXZdhO99JrueAfYOnXiyy6i+7NJ/crrX9s+Li87xyJK9PtXaqye6liYltdQUpT/LGQmn0UsN+cIZA+lybjxZwkZoBB7fzsolL95xpDCRHSD5NzxTBh7SsqyOBNYtgnmNxF5suH3jU3LDKROrwg+RkO5NPonzhJLcibOczZj1HCGCJd++HbU8FflHXNEqHGmBV5wVZmb7XK0/7z+S+s7WP+PML54T3jckfpiSKXJp6BDYgjUWQH6nun3NjXWbqMUU0Mu9Y578eV6Cr2mMqcEdj0VH7LRH8bIUWkqn1drGSlqtxHrquhrtrr4Fb00ioKQ4wUBCp9pjCtMfxhYBp1Tj3l5QHR8tGIJAbfUsRk5Bp9yYwudmhjzVXNoW9PJkiealUKln/Goc+4wRJMu4yIceyDkmaPLd8Rg5Bp0UxLI2oHrerwZ0ghX0DMoXngwE/tkNQdSzfd3tFEE4xXGGhQnbBMCm9NnWWs1d4xjpniZAzuxIwCYwdhajs7Rtg+haEPUVbK5lbUzHQhWp4D5B/ZooDCPgyLTTzI7+15w1QD2xkB8Rb4I38nojrzfyeuXktfyFY6NCtOa1Y2V5+TCuezIq9985e98ovcpvUJm+Qk7f9y2uK24Hvg/D2QK/o8pTcqdCA2Wjoh414ayFRFKMfJ4J3yszc0kG5TtxvEgJqKVKU5AM2Fs+eMsHT5wPSi2T58sI61L5A6nf9X276/+qsJTvltDaWpS/VKhvNFaIq+9cLhU3bRZWSKyP4KUSizZfhbztpZ2gSVH/LJdSZ78NrmOF/epvpGjN3pLI7jSO6i9hZWFQT3ort3+8fWXFjyFQ175zzbGu6v29unDDJPgcddh92oDVb41P1/uqNdXTa3kq6Aj0idv+qJewsmt6xv8tEmplt/S1VsMvfGP+96qR6zY/fY68GP8H7AxvdoEfAAA="}'`,
  },
  {
    templateName: 'RigSpawnNodes',
    displayName: 'Spawn Nodes',
    functionName: 'rig.spawn.nodes',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'internal' },
    hidden: true,
    description: 'Routes display, locator, camera and interaction setup for a rig instance.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn.nodes","version":2,"code":"H4sIAAAAAAAA/+1X32/aMBD+VyxPkzYpQl3pui3SHtpStkpbHzbeSoWM4wSrjh3ZTluE+N93zo8mlJBBhrRu4gl8Pt99vvu+MyzwVCh6Z7B/s8A8wH6+xl7x6eMwlRSWREfgBD6WxYU3fHOWe6YNVxL7R14eIdvwcEAsKU+AdTEYTq7PR/77o+O+R1WcKMmkNf5ijGMuGdUktD5NjVXxRJKYjeEse7SaQC6qhNL+GL86HVx8uPw0xp6FLTD8TMiDRNcqYGaMl7cet0Rw6h9NSwewevUEEMdFvllMlQicXxn6YQY4IfBayuHx+ceT8yrlmeQxsSxAA05iJYMhdxFXcqtpmBrqnNzKWM3vmJ1plUazFWheKgOmBYBzjktva1CRJvMK0Q+VWmZQwE0iyNxD0DhilfYQhTJqgogMEJcWvlILjUKG2TRBodKIIM0j2DOWSMp6+7nG7RLwp9L6fY8Hfr34RvIwZHrCoghS4eXSw0YoC8yBu2/mUyInTNQI5dgBZmAPt5wZ2LHzxFnuiYZFIlJNBPZDIgzzsErcpWsG4ArVPLPCmcsySoXmXRc0sPeEwz7anXFcFU1AV4MalOMuUGKQg/gzNN9diFUo/S5QgIoVkHyxG5Bc4BmjnaGCc9IKZyomlkQ1PKoMONIpc5BgF4pu0FceBEy6AUcLj2AO4Dl9PgJrTTl1HC9CY1BQzziUPenGEM5wNQ1SzRJG7G6jNGf0s6K6PGA1VOVlBX1traXGgO4Kr2HnTcact8VFqgypNOSeBVtLZMvqnwmhHtA3biy6mBEZZTmf2jBU+pLQ2XoB1xqxdqRqAYw8mFkOCUxpCkcAStbtgpJlyE09g1E5yUu2j6b1sqz77Fw7Fdq7lM+FZwEzhPX5s1LgL8xeQbgRtG9jyXj4UirWeMH8TVwp0soVP+/AHql0vLkQlAgx2f3XU2Mtam/d/siTPVmdqNMYrnx2NkRsf8oaI+YPxoZ47e9RB7WcNE/1kjAtrKBCGbYtLRi8cnvj2AsXW+1X50FxB8VtqbgV1hxkt7vsij+A/5rk2tTRQWy/UUcHvbWqo4Pa2tXRb1bHU3NfpDIOI/i/GMHZoe4M++v+5f+62+UvSAx2IuEUAAA="}'`,
  },
  {
    templateName: 'RigSpawnNode',
    displayName: 'Spawn Node',
    functionName: 'rig.spawn.node',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'internal' },
    hidden: true,
    description: 'Spawns one item, block or text display for a rig instance.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn.node","version":2,"code":"H4sIAAAAAAAA/+1ZW2/bNhT+K4SGAjUgGLm06SagD0lcb8GaYGjcvjSFQFO0wpUiBZJKahj+7zukJFu+KJFlx/DQvtgWL4ff+c6V8sQbckm+ay/4OvFY5AX5s+cX34E3ygSBR6xiWARrDE2K1fDLjjxQpZkUXnDk5xLchO9F2OByB4xOev3w5mIQvD06OfWJTFIpqDA6mNx5CROUKDwyAcm0kUkocELvYC/9YRSGs4jkUgV33m9nvct3H/6483wDUzBwm+JHgW5kBMun33xmMGckOBqW8zDqV+WDGCv462QoeWTXlZIf7wEmyF05sX9y8fubi/mJ54Il2NAI9RhOpIj6TC2fLYejTBO7yD5po9h3au6VzOL7BWh+JiKqOICzC6d+Y1CxwuMlDjQCOpGl2kfOckgqZBegiOmU4zEawQBGisWICW2wILS7G9zfpgA4EyY49VkUVNnWgo1GVIU0juEobzr1Pc2lAU8BZev9JxUh5RUHst4Aw+AtzDCqYcaMUzvygBU8pDxTmHvBCHNNfU+mBqRVBiKqiWJuFPZ8KKXM0Ry3QQNzMxzmh9kYx1VhBHTVq0A5aQMlAffn26G5tiIWoZy2gQKeNweSP2wGJA9o2IndwBzOmzZwBKg1x4PFeGM8NrW4sKpAefsklCEPDY4rWGQpa6AyhwZmwf4a/cWiiAqbW0mxIhoDcEaWs2/FP85suBWiPQjmrraEdZ2iDta6FK6pCfNY2SCL5xvWENp1Y4CIyNzMEO+NY7tWar3AY6fyjKM/qTnn/AoOGGBQplZpNtpc5zx0ltC9gsSjxq9nqvvWnTqNNV4rMwdZq+P7iloKE0jDVgRUGgJrwaGc1xReLaRK6lmI4bywkLu9+fOI3p/hN+Z1xVaOhxBSraG6s5BoFwh3aefCru1BuXwqkjjYIJTDf9ewuSDxI9bG1ZpxvTSCOQ8376/WUlmU+d5LxOYzEX+8nJOIFCDc9CqQDomD5QxKzczyq3BXw49wqWnT+KNQU3YWzAed0mx7uI+Mtrti5hC3jJWGtMIJncYZrb5z6NvWZNY6/IOVpugjjTEZo0t7J4DPyDXGM77dmmsm2DXVGsd0DYGVZNi2o+lnnM9gQVWWj3AxcmW5NZSzRb9Z2fw/rXRP+1pbv1jsKMU9VcygWzPmi87gqtsAEBQproa1HTjEjUTQkJL8kuZQ2WPRF8wziq6pipmIt0N2tqZwVwX8Kt0/V+mu2P6AK/dhJ6eN7l8u4uz161en/BOGW2n47cNt2/B0HnMQMdW0b/ub0hRdZkoBdvRJGlxCLyNhADGTSmVq1ayvg5WtBqigls9bF4Ju375YLF9FvmBPzaLOE8mJmkv3F8LAGWRPVKwF7qgIYX6rpOJeMzdMzAem+3aKP+NJu9N9d/fJyh8Urfw/BhzVl9hFHvz8+apXo1MdHecp9CaR67r3obitDa9g5rUzWif/DXHaXcNIJjR+oM2jol1SeCGal98aUqjcxDzLc9NO6BMFm3hwxn+n9Ssulh0AAA=="}'`,
  },
  {
    templateName: 'RigSpawnLocator',
    displayName: 'Spawn Locator',
    functionName: 'rig.spawn.locator',
    category: 'locators',
    icon: { model: 'minecraft:compass', usage: 'internal' },
    hidden: true,
    description: 'Initializes the origin, transform and location of one locator.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn.locator","version":2,"code":"H4sIAAAAAAAA/81WUU/bMBD+K5EnJCpZVWmBbZH2AHRslRgv441WkWs7qYVjR7YDlKr/feekaRNKWQNo2lPj8/m77z7fnbtAU6npnUXh7QIJhsJyjfDqN0RxrigsiUnACXwcT1fe8OUt99xYoRUKe7hEKDYwYsSR6gRYF8PL6Pr8Jjzp9QeY6jTTiitnw8UYpUJxakjsQppbp9NIkZSP4Sx/dIZALKqlNuEYfTodXnz+/nWMsIMtMPzOyIMKrjQlTpsxWk6wcEQKGvamlQtYcT2EpxOlmnEJERqxgROxFsDrVgjsqdwuployD1txeZgBEjhvcbzsn385Pt9wPFMiJY6zYChIqhW7FB6xQVVP49xS7+RX1hlxx93M6DyZNTLBuWLcSCDnHZd4b1KJIfMNo5ESTkDsJ24DN+OBNiIRCgdwRtlYmzQgigXSqwoXG+g4gLsq19p0P4b7ZAmkc+XCARascQ9WiTjmJuJJAqHQcomRldpBfUHCu6suUxGXtbLzNeSLkYHNzTP/7R4dLDKZGyJRGBNpOUY680nWDIxbakRhhTMjZR1RlAejYY3K0VuoFEX3Pja/PESTSv8tVOAuN0TKRTsiZeNVJVKjM3gLHQVpbfis5kc7QtcAERQnN1yOX+UylZEjSY2MrrBuTF7QgV0oABv8FIxx5YcgXXmwOTAX9PmYrN3Kqa/wFTSC/upar1h31USoYPbSuLXcRffEtJu45YEXRO0WNiBFdXnV0GV7d9RO1N2AR0XWa5l+cHcm5QgC3BBI5h8k7ZU+gJ3Dotk65bdgnUp42z2AV8fMD9fqYL9bTsBaXrmy5J6z92lVNtZ+Un37j9VZvwvvEEjl6TafrWiMxySXLsoeO3tP25bI887ew7Ml8lNn7znYDtk01Hh9qrVEbqhx0izJC8PhWb8S1u2uTUqkjNr/RXyxOoun+uMmVfXc7uy/1xDLx/lvMkJzNIrp2cjPM+YFrEb+ZPkHKSvJx24LAAA="}'`,
  },
  {
    templateName: 'RigSpawnCamera',
    displayName: 'Spawn Camera',
    functionName: 'rig.spawn.camera',
    category: 'cameras',
    icon: { model: 'minecraft:spyglass', usage: 'internal' },
    hidden: true,
    description: 'Spawns one camera item display for a rig instance.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn.camera","version":2,"code":"H4sIAAAAAAAA/81Y30/bMBD+VyJPSFSKqg7GfkTaA7SwIW08bGwvdIpc2w3eHDuyHUZW9X/f2WlpAmlp2rLxRH22z999/u58YYJGQpFfBkVXE8QpisoxCmd/IzTOJYEh1gksgjWWpbPV8MtZbpg2XEkU9cLSg58IEcUWz3eAdTI4iy9OLqOj3sFhSFSaKcmkNdFkiFIuGdF4bCOSG6vSWOKUDWEvu7Uaw1lECaWjIXrxetB/c/puiEILU2D4muHfMujDco2HaPoj5BYLTqLeaL4CrGH1BIcmThVlAg6oTpisSAQ2BpxXzXCwg3I1GSlBnd85lt/X4AoWP8B4dnDy9tXJAuOx5Cm2jAYDjlMl6Rl3HmtY1WicG+IWuZGxmv9i9lqrPLmuhRLmkjItAJxbOA3XBpVoXNxjzQRwAQHx1AWOlYBykwlcBGOlAxxongRcGoslYd3d4P0xBaC5tNFhyGmdfMnHY6ZjliRwFJpOQ2SEsqApCHK50jIZM1GRmtMNmEFX3HJmYMYWmbPcYA2DTOQaCxSNsTAsRCqz4K1ioMwQzb0V9pzOvSzQvNwEDczd4bC3tjWO89klBOeDCpSDTaB43W+H5rNzUYdyuAkUqC4LIOWgHZAy9WEn9oYFnFebwJEQ1gIPlkVrPBfgwedRBcrRSigjEVucVLCoua9LnXs0MAv3b4KPnFImXRUmsxW0AOCc3K/TFX28duk2c40gmbvGEdYtEx55YE3l3jAbl9nSouKXGxoo7XobYCKqvGjI+LWze6nX5Q5f+qDvWPrA7LEQ53DAJYZg/kHQjug9mNn3qdYpf3PamfFuuntQnHSxf0dO6CYVbOOyElYuDb5hdDuqyqxaj6n3z5cceMmkgTcp3YIfmacP4Tw4jbIxzoWNs9vO2kW/peeis3YNb+n5T2ftktzOs66xsbq6tvRcY+Oorsi+ZtBgfOLGLpdmAgfEsx3by3NlvqzWV/mS3vOHuV6ecP75cpVpAF3XquQTjNhYjX42BFhz+Akb61uWYrk33xgVGzHWeLO97RKwt12W9WqpVCNjULayXwkW5UOqE2Yd655O3y88AUeNqpr3XLvTVVOVXCE0Zvv+q+rS9xr/iIpG4J6KmG/5rPl+er1X7bnFvl3gjyhpd7Hv7sWvfIltpP8EcFS79Vl//u0bfIA0x7SMjuMsY5J+xwI66//Z6jQw0raZ2awoPBHNBw9UN+DE/n+eV7aUeV4rIm0vYHeqXNF2w9Ml4vb/fGtdMp+iEO1avRs0yr1aN3zvUzjPYMD6j34Kr9t7fWGgaASn/AUWtuTbTxUAAA=="}'`,
  },
  {
    templateName: 'RigSpawnInteraction',
    displayName: 'Spawn Interaction',
    functionName: 'rig.spawn.interaction',
    category: 'interactions',
    icon: { model: 'minecraft:tripwire_hook', usage: 'internal' },
    hidden: true,
    description: 'Spawns one interaction entity for a rig instance.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spawn.interaction","version":2,"code":"H4sIAAAAAAAA/81Y227bOBD9FYFFgRoQjNRp2q2AfUjiZDdA24cm7UtdCDRFy9xQpEBSSVzD/75DSo6lWHIkW7082bwNz5w5HA61RFMuya1GwbclYhEK8jbyi98AzTJBoIlVDJNgjqFJMRv+2Z47qjSTAgVHfm7BDfgowgavV0DvcnwZfjq7CU6ORsc+kUkqBRVGB8sJSpigROGZCUimjUxCgRM6gbX0wSgMexHJpQom6MXb8fm7i/cT5BsYgo7rFN8L70oYqjAxgGKCVt99ZjBnJDiarqdBr1/exkIKExlRDruUB4xi6T1TNJxLeQvblMcAggX1bTmVPLLG16ju52APJm+hvRyd/fXmbIP2VLAEGxp5Y4YTKaJLZi1WAMvpLNPETrItDXhuqZkrmcXzij9+JiKqOICzE1d+a1Cxwosn/GkPQuGxDYkeBIaZhTeTysOeYjEMaoMFocN+4H5fAc5MmODYZ1ElAFqw2YyqkMYxbIVWKx9pLg2IC3xsllwqQspLmrMCgm7nB6MaRswitT13WEEj5ZnCHAUzzDX1kUyt16WOiGoCSjBuD3SxtrJB83ofNDD2iMM8mM44roogeFfjEpTRPlCc9g9D89GaqEI53gcKpJkNkLzRDUieA2Aldh0bOG/2gSPArQ0eLBad8XwCC57bdgPlZCeUKQ8NjktY5NrWjcocGhiF+GvvXxZFVNh0TIoZ0QKAM/I0YZf08dYet8I0gsM81JawYem8I4euLvlrasL8yHTI//mCGl6Hrg+AEZlHG4596yPeaLXZ4Gvn+SNV/1BzyvkVbHCDwZlf4LRl+yWMvHLnbZD/Z9GgTL4evoQ0pRavHhny7QwJa5ko+ZYJje9odBhf+flqR9fffzhDcK8JDVdUcgBJIku2MW3tFtEZzrgJ04dB6zugo+XFoHVK72j5x6B1hu5mWVXY2J1sO1qusHFSleW5olBvfGDaNOszhg3CYsXhGt15aPrQ1z2LzLxvac0pi+emvayaL6Ex03jKN/fQZ6qheNfsjpYvIncNlyrxhnBsXUzNBnakH06JCeX0v5roVmx+wNq48m3RbI3NuueyvGB6LgQqJ4oOWuul1q6xRUCrNA3MQf1tLcDLgsBcCKIrF4pyRths2UhEXvXvdW6axXMhWmhnHfVilDaCalZPjQkDDlBLwrXTS1VS21QRLjX9BVzV5ph1Qb5XlmmnRrgzm1V0Tc25e3vfuDDupK4/KmqBOypCdmCl4x5b7QqdP833wxx/Rkn9+d5fEVh6pu+l/xhwlJ9yxQn+8gVep/U+NdFxmkK+jL5ibjPub6x+axjpWtrulxR+Es2jLdWNGTG/n+fnXxlZVskkXaPQnzR3PMcI5jzs/p22c978GdmobwmPnn7tyFJo0J7rSqgyIG6w1f+n+XRzQBcAAA=="}'`,
  },
  {
    templateName: 'RigAnimate',
    displayName: 'Animate',
    functionName: 'rig.animate',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'runtime' },
    description:
      'Sets the rig to the specified ticks pose.\nResets the selection and restores your previous selection.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.animate","version":2,"code":"H4sIAAAAAAAA/9VW30/bMBD+VyLvNUJd+bEt0h7GSrU+jE2j7AVQ5NpO6uHYkX1hdFX/952TFtKShFLYpr1AbJ+/++58913nZKIMu3YkupgTyUlUrUm4/B+RpNAMl9SmaIQ2ILKlNX75nRthnTSaRL2wQigPQsIp0NUN3J0PhvHp8Tg67PX3Q2ay3GihwUXzS5JJLZilCUSscGCyWNNMXOJdcQuWoi9mlLHRJXl1NPj45uTdJQkBj3Djg5YZBbRdXIUSqJIs6k1Wh7gb1sERw6NezCdGcW+3gv05lR4jfOBu2D9+e3D8wB0PBpJmRvOhtJu+zSQpHPNGfuXAymsBU2uKdLpGLSw0F1YhOW+4CLcmlVo6u2d0JsAFMBWBlWkApvx0uWAykUgTJD5tkBsn9v4tzW/CrYg6oQQDLJiAah5YgQ+Of4KZKWyQW3EjTeHujV6I99UCCRcaon4oeVQvCqdlkggbizRFV2SxCIlTBrCaMdj2Gs91LFStyH3F+tLnuAez3H/DLeAiV4WlikQJVU6ExOQ+qtoGF45ZWe7inZF2QDUTwWhQo/J6FyqZ4eX2M9h89hDrVPq7UKHYNs9jUjWeL5o1Nvu7sIF7KrrInkxlLDMRSF31Vo3LwU71okHYfJMQFwktFMQ3VBWiEW5ptw72umTTGg3YoqHevH+jqtw2RHXYGdVExUDTGhOzAh567z4uPEY3LvgkORfaDxK2NOEz5C3Z5qip1dqR79slNkGB26OV/pKSVNOwQpXBrNmnzavqwkYy7xQIjxwz5et4OdlaIVL/fDXc5Quf3cnfGCkKCM7PRwNXZsov0WJQvf5a//s83CXufXv8jCoVP31iN2ag1LKdQm+EW+lRC2K3xjUiLmWlBbBbqRoBoR2tW2ma87fq7RbIg5bq3tOmHJddVe5rKDaTHw3PvFYqjwDJ5G92yxqz717bRu4ky2HmCQCO8kkB/uLpl3GNsqUMR7x3iT+2mG8QhNc1yTQ22zFVfz7Kr4rOhD3111/0ER4VlzP5S3SLSncLNw6Y3naa9F+/2IkGCTMvyp0RMWWq+dYY0pb2V4vfy6vI338NAAA="}'`,
  },
  {
    templateName: 'RigAnimateNoReset',
    displayName: 'Animate No Reset',
    functionName: 'rig.animate.noReset',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'runtime' },
    description:
      'Sets the rig to the specified ticks pose.\nKeeps the rig-entities selection active after animating.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.animate.noReset","version":2,"code":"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"}'`,
  },
  {
    templateName: 'RigAnimateLocationNodes',
    displayName: 'Animate Location Nodes',
    functionName: 'rig.animate.locationNodes',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'internal' },
    hidden: true,
    description:
      'Updates locator, camera, and interaction transforms for the normalized animation frame.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.animate.locationNodes","version":2,"code":"H4sIAAAAAAAA/+1Y32/aMBD+VyJPk1YpQ9Cu3RZpD/2FVqnrU7eXUUXGdsCaYyPb6doh/vedk9AmkEBIyzZ1vIDj2Hffnb+7zzBFQ6HID4OC71PEKQqyZ+Tn3wGKEkngEesRLII1lsX5ahi5mVumDVcSBV0/s5C+8BHFFs93wOz0rB9enVwHh939A5+oeKIkk9YE0wGKuWRE48gGJDFWxaHEMRvAXnZnNQZfRAmlgwF6dXR2+v784wD5Fl7BxLHkMbbMu1QEWwDhXSnKzADNbnxuseAk6A7na2HWL/oCk87J9+lQCerWzb38HANk8LHkvb9/8uHdyZJ36p1xHCtJ+9xZLPlWwygxxC1yT8Zq/oPZsVbJaFyC5ieSMi0AnFs48xuDGml8/4jo6wSyzownXD6U9j0CmdTY97CkHpcWxiTNExiRJlI6Nh58enbMPAlPAPsXxIPTwNy6SIOBzvMEdTODaBJpgwOf06B4FEbyKGI6ZKMRuEKzmY+MUBYoBZmoJ9pEhkwUmOZo4/hHYc7eT9zY3ll4mIhEY4GCCAvDfKQmLrbCBHCGaJ7Owp4LaSyWhHkXZwUovTZQYqCjeBqaL85EGcp+GyjuTJ+G5PiBFSU0B23QpLx6hCOTeGM4fWcCSE3Znfem93aIDaN7BVzvWnHH1chkERhlEU6EDW+xSFiluXxd2VgvRVMbldVJBfecfyWyPHMoVO6682NUhyujGorQ4lEBiZobvgZnLix4C16M95lTyqRr7CRfQe8BNieLrb9AuyNXwrlppPmok/UJ1hF5+027L0oRVkmJZhOG7WZicov1cmLz9gYvDFHpObkm07hvVNp08byGN2/Smt3r5D5CTk3BTyINvmW0cV9oeCDHQqif3iU31jsdYzlipngyfaXPMRkvZ3LpbJa2PJ4FdH7o0g4JqBSBLQAlJUDO9LnJusPjUZjl7amHt5hoR6Jswo32smGe/b2Vqe+WY/6G9fkdpNBsELUTvfqYCRYi3PwCtIqz13PhfVbyznWmxuJqjlZazOWixuBqBWpXs6t1pNLmXEVqLK5WgMqWfVhqtQvtTihMH0SwnjWG2S2VSjrm9KE5mXKxdGwFuarKpu3hNSBvr1yTn/5McaVXvn+5nNayf3+RbEl6lb/M963qaEQow2pb2tr16xr/s6l29ltkq6Kdudhp9l/R7Cz5L0iys4D+W8VeV687wW4u2FkuTalQtifXjYm7U+tWzG9RTA9/LNQWU6X+n2ZIXoL8F/5+3OodoOBndxH4KxeBwgm8oNtAIar/9krQqIZ394Lm94JCQs1y8WzvhrAZmXfXhPbVUPPD/qKw9w+o+83sN4GEmV/qHQAA"}'`,
  },
  {
    templateName: 'RigRemove',
    displayName: 'Remove',
    functionName: 'rig.remove',
    category: 'core',
    icon: { model: 'minecraft:barrier', usage: 'setup' },
    description:
      'Removes the rig instance.\nResets the selection and restores your previous selection.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.remove","version":2,"code":"H4sIAAAAAAAA/+1WbW8TORD+K9aeTjqkVRXKUY5VqURJe9cPFEQLX2i1cuzZja+7dvBLYC/Kf2fsTZrdNAmbEhWQ7kubtcePn5l5ZjyTaFAodmOi5OMkEjxK6u8onv1PosxJhp9U52iENhbKmTX+8itj0EYoGSW9uEYIG3HEqaXzE7g66Z+m58eXydPe/pOYqXKkJEhrkslVVAoJTNPMJswZq8pU0hKu8Cx8sZriXUwVSidX0W8H/VfPTp5fRbHFLVx4B6Uao+n0OhaWFoIlvcF8D1fjJrbnkZaKQ4HQzY0B1VqARtTmKt7oOXycDFTBPeycxOchIqHxHXKn+8d//Xm8IPdSipJa4KQvaKkkPxV6maoaZM4wb+S/jNXiBuxQK5cPW57ETnLQBZLzhtO4M6lc02o5XIbYIRAtciKksVQy2PvRtAzYmpWBAphFOREqOdGAcsA/pFJOk5GGsVDOLIx2xPt6ioSdtMnjWPCWNIwUWQY6hTzHq6LpNI5MoSxqHZ1dXwEjmULRKAGvZ18YHNdsNfK/7ReLH6PCaVpESUYLA3GkRt6rxgIHw7QIq3jmbJYuctZvUHl8HyqhDr6PzWsP0aayfx8qPk3MLrhIF7oHZNQVNh3TwsFKuJldG6wX2Kx1xGp3x4+LcD/5QDV563QOCCqV9WCHGvhRjxx6tR69IIdBzUenHpQccqpvUvrJ0aOT8N02usSLGoF5sjEwgyK1NG84o+bcwl0+NLiN+TfkH8E5SN+P2cyEV+i6YMsdu5GUAy/wGXaEZb+nQxuIAqdVLR+rEeOut+v69YHl3M4rFbcMUyG/vuw6V1LuBdDAnWnk4rZNXCJFsOT9+7O+CYHyn2jRr/XTqhMfhtu4vXgI//GFE1aAua/7K0F9Cn/HnT9CET+qfwv+aG/FbU4aOga+Pgx/g+2j/D/4MjObQuIDnqrBvw8UlRbJE3+g8jlezzCAVimdy22ZZAuwfgiberlV1PobRLarqph3vHtpYkPf+6bQNWX4IvrjOIsw7zcSkI3eq3S547qon5aOEu4chPUt86WsyIhqS1RGwm3z7vmaWjYk7+CTQ99LlEuzi4bOj0+AWeFuo5U+3U0fzzHOQF7RsLYth4N2ehenNqWZFaom0CXP4Mn+OqJZ9L2u6tkOHh2hOIaazjPXdvAM9zU1nceo7dCFtIgexGJ2MJD8X13fXV0bn9KlVwoJPsR71GVKazEL48KZOSlHtvIELL5oAxeG5vM3lzvsHTucOrb38m1BK9Dn/vhOk/DNofZC/NcaTu4Osz/viPBDM7ZyUNy2XjvaX0+/AljJnIw9EwAA"}'`,
  },
  {
    templateName: 'RigSelectNodes',
    displayName: 'Select Nodes',
    functionName: 'rig.selectNodes',
    category: 'helpers',
    icon: { model: 'minecraft:purpur_block', usage: 'runtime' },
    description:
      'Selects the specified rig nodes.\nIf no node IDs are provided, selects all nodes in the rig.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.selectNodes","version":2,"code":"H4sIAAAAAAAA/92WUU/bMBCA/0rkCYlKEYKysS1vQNut0sbDgL1QFLm2k3o4dmY7jK7qf985SVnSkhRY1bFJlRrb57vvzndnz9BYKHJjUHA1Q5yioBgjv/wPUJRJAkOsYxACGcuSUhq+3Mwt04YriYJ9v9CQL/iIYosXO2B21huEZycXwZv97qFPVJIqyaQ1wWyEEi4Z0TiyAcmMVUkoccJGsJfdWY3BFlFC6WCEXh31Tt/234+Qb2EJJs6ZYMR6Z4oyM0Lza59bLDgJ9scLCZj1qxYcTZiAvAAD1YU00/ALc7fBQHUJjDucq9lYCep0L3h+TEAdCK9wDron716f/OY8ljzBllGvx3GiJB1wp7HGq8ZRZogTciNjNb9hdqJVFk9q7viZpEwLgHOCc//RULHG0+XIGc9OmGdSRnjEAU/z2JMumHt/l24YAUZO4g17xsOaealWt5wy6numRMdCFLAel7kfQL8h7us5AGfSBl2f01qaGMmjiOmQxTGYQvO5j4xQFrIfnG2uiVSGTFSKwmW4KxUKc3aaum97Z2GQikxjgYIIC8N8pFILeioT4C7RPJ+FPUNpLJbERamCcvAclLwm/ozms1NRR+k+B8Ud6pCaJhirsxpLMa6jnJWpU0E5bEUZi9DiuMKiFqoGzlXHAssQceN95JQy6XoiKUXoFMg5We6alTAcuZQqdSOXp0US540L5WAP9V4ehbdYP637FhsaI2qIykPqUr2WvY7v3qFP3Nhz/pP1v2fgfQVQYwIF5AxAByOwEeKUx6I8Kal00uyPYXaDDrW603bWD2p0h7IDK7t5IXSKb047e3BLcctr1jJp8C2jtZKrxe8Dsz1O7FcssrbzLZIgVONv2whJjbDvvJpeXrpqbcIjSlqtxANsNVVfmM20bE0SIlRRQ4/Jkm1mfVuayCxZ1XnQfOj/RNG8qJppM1j0/CWDOxyu6bvd8mD9g07tqmkswS1W4P9QgFts0zU/TjWDl5oro2Y2zVIQ2lhz2Gg5rO037Rnf/AS5gBfO/QvkWAj1w3NR8k4nWMZ5gO9jOFC6j8lkNWIrj5GVLY9vWAuVLyCBnt5CoDfp6e7a1uXnM8WRdjrNXf84hdDQ5TaztgLXh/BFPA2u578AiY4TQiIQAAA="}'`,
  },
  {
    templateName: 'RigSpectateCamera',
    displayName: 'Spectate Camera',
    functionName: 'rig.spectateCamera',
    category: 'cameras',
    icon: { model: 'minecraft:spyglass', usage: 'runtime' },
    description: 'Makes the selected/default player spectate a rig camera.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.spectateCamera","version":2,"code":"H4sIAAAAAAAA/8WU32/TMBDH/5XICIlJURkdDMgbW1exh4EEFS/rFLn2JbXm2JF9Hquq/u+ck5Ql+8XokHhKfD7fffy9863ZQltx6Vl2vmZKsqxds7T7ZqwIRtCSu5KcyAeh6rzpL1quwHllDcv20zZCs5EyyZFvT5B1PZnmX45m2bv98UEqbFVbAwZ9tp6zShkQjheYieDRVrnhFczpLFyj45RLWG1dNmcvDifH708+zlmKtEWG7zUI5AjJMZ1wfM42F6lCrpXI9hdbJ7Km/SQRKK+sBE05+hu+XpWae0/x+2bKHWnO1wurZYy7xfm5pFDkfAdzOj768PboBvOTURVRymSieGWNnKoYccBqF0XwIjrFlUenLgGXzoZyObhKGowEpwkuOm7SJ0OVjq9uiM74JfgEl5B40KQhyNcSCh40JrXmK3CJ30rLE6fKRDQCj/4N9cWGcIPBbJwqOSyBUUUBLoeypFRss0mZ1xapueiqD7dcbXLQvZ6LDRQ7UZINV3X8x2ukRa2D45plBdceUmZrpDg9gwQvnGqsdObUeORGQHI66aG82QWl6bfn0ZzFEEOU8S4obSmfx9K+tyHMwaMwC50jL3s0dhtrGhNEHNomzX3yWUkJJg4d0bnIFbErcXss9YQ4jE3VxWbUsKNt/7akrGG7b76pIr/i7u8mXHvglqwx6UvaedWUeq/9V3Jv1OrtW0O72BuF0DSnF7apQTCeX4EcNHy80G8FfnB3cq08+kiK9NAWAePBL19nvbs5LugBRjaaMIKikMqNkl2pjXXVw1IIa9BZfY8WA5RvgMGZR7MKbduSPiVtO3DyLv4fkncT37r4GnaP+d+Lu9tTmbnQeykl6QrJlMSljlCmZHd1ghndvKnN/crceUEPBaDNX2COV7YsCAAA"}'`,
  },
  {
    templateName: 'RigSetVariant',
    displayName: 'Set Variant',
    functionName: 'rig.setVariant',
    category: 'variants',
    icon: { model: 'minecraft:painting', usage: 'runtime' },
    description:
      'Applies the specified variant to the rig instance.\nResets the selection and restores your previous selection.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.setVariant","version":2,"code":"H4sIAAAAAAAA/+1ZbW/bNhD+K5qGASsgGJnTZp3QFmjmZM2HeEGd9ksdGDR5krlSpEBSbjzD/31HWbYlx3IcxcGWzh8SW+Tx9NzbQ/I89YdC0a/GD79Mfc78cP7sB8Vn6EeZpPhIdIxCKGMhKaTxmxsZgzZcST88CuYa8onAZ8SSxQocnXbOB93T6/DVUfs4oCpJlQRpTTjt+wmXQDWJbEgzY1UykCSBPq6FW6sJvosqoXTY93886fz+69lvfT+wOIUDPbDeZ6I5kbbvz24CbongNDwaLgRwNCi/wIEZJIqBQP3liZRwabmMUXd5GN/rkHyZDpVgTu8CyrcRqkLhOxDP26evX56uIL6XPCEWmNfhJFGSnXOnsYJVDaPMUCfknozV/CvYkVZZPKqYEmSSgRYIzgnOgp1BxZpMSojSVHAwnh2BZ1KgPOIIbzx3o2dVPqF57HFpLJEUWv8u3o9gwBZwQQC1mG0ekczTgNmC/7yJyrSXahhzlZmV0J5w38wQcCZt2A44qySNkTyKQA8gxryZ+bNZ4BuhLJYCGltfIKkcgChViEt3VzcMx+wkdd/trcWHVGSaCD+MiDAQ+Cp1VpUGGBiqeT6Kay6KcHkXnRKUX5pAySvkcWgunYoqlHYTKEVeroNhEJFM2MGYiAw26ivkqtqKZTmoWnuszu6YU7BMyZrjrdYMxcCSuARALTSdu9c5c3Aag2a8D5wxkI5jaSHCJgiX03UWLnnyxGVlodvHWm1hiSwhBjVUjjLoL/0wNp8vWHPjssRwylCVx8XVy84lELvAlfQWse0t6/saISK5f/p00TG5s9wjSnRKAVwkuHPF0ndvt9nvtA/U8K8NLqgoySmnXhGP9uRHF7mfcObnvOBetCR+mJJPM2nIGFjFrRWgGPOzW26sW0QsMtows25h98/rEnxNKDKdez1uPtS5EdXLVUlJpZN6a6mSVivxMHPdDn/X3jkpvMl5/13JcO+Ndh5/xxSyuVTWA2dUa+d0qq+2DoxBoLV6WXFXoBNuzDx5l4680rj/d2CYxRssLxXedg6rx/GeMa+XEgpmCeQa9xs8vSB/eZegYzx8NAHUlIa6eP5aQvnA45HAP9sQxMvG0ZlX8wJHD/dZ1gTAq4YAzrRWq9S4BGNIDF7PTgQ0gXFSrc7SsgbVtcZINtNya01ToeYbyy5F/V+iMKyAC3OWpHbyrDlrhHbiuXTi5S44kNeBvA7k9czIK//O2YsWSMst/67PYsvrYpna0PYFr6nISw7HtQPjHRjve2K8VTul0b393qbKxjv5D2/3RoD762EUnuiunVcf5I6dNpXiRdv3ku1tumahbFej8AfYDqc2p7D9ZSa4btb/OLr333e2NKge6XtKhBg8/AeajXbl3ef9uWnRQa7R+DTp3lTnPVlyvN5sJWkqJp/La5+euHdqudZfrJ/uSLq1q/r0Vl4JMgHddcv3GoR7O9Q9/vf8RFbbmd5eNjJL7tp/1JQ3nlHEztzdauI6+49gwh3lb2b/AFM46abiHgAA"}'`,
  },
  {
    templateName: 'RigApplyVariantNodes',
    displayName: 'Apply Variant Nodes',
    functionName: 'rig.applyVariantNodes',
    category: 'variants',
    icon: { model: 'minecraft:painting', usage: 'internal' },
    hidden: true,
    description: 'Applies resolved variant node items to their spawned entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.applyVariantNodes","version":2,"code":"H4sIAAAAAAAA/+1Z227jNhD9FVVFgQYQjGyy3bYC+pDETmugm4fGuy/rhUBTtM2GIgWSSmIY/vcOKTmWfJFv9GWLfbJE8XLmzOFwhh77PSbwk/LDL2Ofxn6Yv/tB8Rv6/YxjeEVyAJ2gjyZJ0RueTMszkYoK7oeXQT6D/RD4MdJoOgJax8376OG2E/5yeXUdYJGkghOuVTju+gnlBEvU1yHOlBZJxFFCujCWvGqJYC0smJBh1//xQ/Pu19bvXT/Q8AkabtKUjbzPSFLEtfcgYqK6/uRrQDViFIeXvWlHaA3KCxlQUQL9GaxT/pAiyjXlA1ij3AzrG0Rfxj3BYjPvFNLLEKaCzgtQ769uf3t/W4LKaYI0ib0mRYng8T01M1awil4/U9h0Mm9KS/pE9FCKbDCsmBJkPCaSATjTcRJsDGog0ahKHiXKk0QJ9gzIngseOfDiWUd7Wnh6SKj0VIpeYD0PfEY1jGq4wf51AqAzrsPrgMYVRyhO+30iIzIAX0z8ySTwFRMaZAYGrxZfyiPCSuozUjKajKFNj1LzrF81vKQsk4j5YR8xRQJfpBrmKTWAlLCkthXGtLnSiGPitZslKO92gWJVtx+aj2aKKpSrXaAUDt8PTLH7Sliud8FiRKdmSBhV20N5eBNuCc37WjQ9Fmk0KMER08k6MiMGD3wF/yvvLxrHhJtQiIse8QiwUzwfLEtO+WAEXkztSzpoIBOwCsZsuPItumWBVxEdgYO2i735gOVubhVbFzooLAqWOalsLQP3zb47SWBD/208sRKlJCl0cgDS+L8OWZ0TV05YY2v93t1QFjeMiRfPMOTdDREf2AXf+LsXsoXwcJGtBYUsDJnxLRGGSGqQwIGBYQhAsTIsNsp0ysPLyAaujlnVtZt29VIeruYmtLyUA2OF4D+JbsN0HXDfSspo/1wYW2ogoERayApLFRv/2EI+XMhkNRNYcC0FW0JFZcHHJ5rWromZUGTTRd0p1mirHZ+3XOHLXmJ1x5ZN7UafPkFe4ZIxc+z9BF9+trvhIn+m8UWDLJ5HGVcIMtGNGd3J64skNynWnxGDwH74mLAZyxWEFlpbtZJUj75v7ZmTG7btmLt7Xjhw/hcbtCaRw4ixaPsyeinAmKqUoVHzEIavofPdfC4LCoLJYfPMIH2rR2pekx3hQHXGw6x0c8dCTPooY3o1Dz+4I8JdJEBxv2HQtvNrpzM+6gFpZC5CMkkiM4k6kzTVBYPLU3FTK31bajpIGbqrinbb+XNSeiTa3heZAP2opdrjND90/4N51eaceV540Ti6i1eeJcexV7su2Tc4g09utPPUcKPM6xRmb3G7t7XRmxQrczbfpBC34/lqam0kWHeN5Tpx2voy9JRF2D8EcgbuMrAyGBWJ3r8nJLQ109ZKoLn+omKMgxCRZTT2nB8A0790Nq4b7+z/nB17w6zBKKLtQW28YvocfhfYWDljY79D4rQllXONzFOzTi4Vu9pFOVzk0ts41+U9wYIR687Dudpe5fXH8tp+z+hDmKo/Gk5SUB9+R+SQj3Frf15CujWwvivJZV1NXmtuaf63QuqA2eevozMjzV0YP3r1X5OkzqXHYKcPtv8HBiTcCM4mAAA="}'`,
  },
  {
    templateName: 'RigMove',
    displayName: 'Move',
    functionName: 'rig.move',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'runtime' },
    description:
      'Moves the rig instance to the specified location.\nResets the selection and restores your previous selection.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.move","version":2,"code":"H4sIAAAAAAAA/+1ZW2/bNhT+K4KGAQsgBKnTyyZgD01sr8bSrGjdvjSBQFO0zZUiBfLIjWv4v+9QF0d2JEV27bQL8pKYhzyH37l9pOmFOxKKfjGu/3nh8tD1s7Hr5f99d5xIikOiJ7gI1wCL8tX4yUpmTBuupOufeJmFdMJzQwKk0EDpotsPLs+G/ouTzqlHVRQrySQYf3HlRlwyqskYfJoYUFEgScSuUJfdgCa4F1VCaf/K/eVl9/xV748r1wOcQsFbNcOFy2uPAxGc+iejYgalXtkyGrAmPy9GSoR2XWHz6xQBosU7e/U7Z78/P7vd67XkEQEWOl1OIiXDPtebe6vRODHULrIjA5p/YTDVKplM16B5iQyZFgjOLlx6rUFNNJmve28cmDJH84nDpQEiKXNApTITM8rHHAFjJglgio5/LNz3zDDI8BomGLWQHCJDRzPMOv5x5irRTqzZjKvE3C7aE+7rJQJOJPgdj4d+uTiM5OMx0wGbTHArd7n0XCMUYEmjs/WFHsuAiVKl27K19R+iDOax/Qw3gINYJJoI1x8TYZjnqth6VRKEzFDNUynqDIpEDrolKM92gRKpMBW3QwM6uQPmrbWwjqSzCxKswVsc2WC7qFzkRVwCcroLEMCqipWGLm6e2luhkklKW2xMEgHBjIiEVRrO162bfZbi2iq0wxyJs4Jy69rzRtdGIgAyKYFQhc2+3di6hNNYScZ5w8OQWScJzZeEc4TM6SbFl/L70rZKbttFajmOkGjcFFHVCYFdjdHS2x0SmcJGEFcdj1OGqqxWsEtbd+TEpq1kN8/shxXdDBEiA+fjx0HXpGGyQ1zRzbK+1m82CKuo/fkQ/uOByIEzs6v7lUZtAn/Fmd9SMjjKPvPw6Lhit0QaMmNhfRj+YtDlFD7Z5jBNIbEBD9To3weKyhrInlWY2xzXI0yNzgNSlNv3gqyglXZgu9zEw3dlNipqclW1D+dFRsw71V5bTvqbsdg5T7RG7M57BYXbq4AUtFjr5h2mqlLdJop8vKf+3Wy19OKldMDD5ibbKIlPRPduuIFyg2lC8ZJjt8RrJ7WOobHy4aV0VO+hZjEjsJ8CsR4dlKDaRq35RlRfj0M8i1fl+FoI9dW5wGg751MiJynNrDLRV7pH6PRuJOtrsFBpn7rC5OHPl9qjIA+5yST56OhYoQKX95Tu1vluJJn2xy4lQgTbfzuthJRe2fdX0cW1u9bHXWLW3HedzTtbEuOAXeR6TdVIhcr4uaYc79Vo5p6DsStFsSaPiFwzhw7KrS1j9kSte6PWLOI5s2aDJ2L9eYj1vp5rfuz4zq8Cp9WkfZ5heoyczSWga2kRPiLiLnl1UPbeJnpPFL43Ci+FPefxkuSJzH8eMm/VhzU35UFJ9wcyb+PL2VrS059THoDCWz3KbjC1SNjA9KIY5hYAgOajBKzi5T/DvdH3Xh8Zt/fynSBzpi+t+l6TcO8b9gf+jbmNb9fNzVj5+8VJO3b5X2es8l14235tuf56+R/YfMk1Wx8AAA=="}'`,
  },
  {
    templateName: 'RigLoadAnimation',
    displayName: 'Load Animation',
    functionName: 'rig.loadAnimation',
    category: 'core',
    icon: { model: 'minecraft:sniffer_egg', usage: 'internal' },
    hidden: true,
    description: 'Loads the pose or transform of the specified node for the selected animation.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.loadAnimation","version":2,"code":"H4sIAAAAAAAA/7VWbU/bMBD+K5GnSUOKEO/b8m1QuiEBkybEF4oi17m0Fo4d2U4Hqvrfd5c0bVJoRUP3qfH5fM/z+M53nbKhMuLJsehhymTComrNwvlvxNJCC1xyO0In9PGQzb3xiywTsE4azaKDsIpQboQs4Z7XJ9A67fXj2/O76PTg6DgUJsuNBu1dNB2wTGoQlqc+EoXzJos1z2CAZ+HZW45YwihjowH7dNa7+Hr5fcBCj1touDY8CX5omXGPFAZs9hhKz5UU0cGw9kFr2MTAUBT8YTo0KiG/OvrfMVLF2K9Q+0fn307Ol6gVICRBT/LM6KQvKWIL2wzTwglyopXzVj6BH1tTjMYtamGhE7AKyZHjLHw3qZHlL+17cIEfQ5AbB4GxAXprlxqbBSYtN1wOQqYSWWuTQJCSD5lBgSAtvL7F/d1IeZyhhkL76DiUSdRMgNMyTcHGMBohFJvNQuaU8VhAqH99WeU6BtWoKyoSNFtwhfJo9y85rSfc4iJXheWKRSlXDkJmclLWMCTghJWlFc/8qWIsmRx2YZLhvaolEf/styZyQyGCq16DylEXKpTMjzFZPKo2m+MubKjgPsbmliIsWZx0YZFa+l3Q0EXZpCDlmPp4wlUBb0ab+7VjHZZk1mrwtngloV/CLzWcdtFQ0rygZ7UrIWfbK7knCBfkYJdNI0hX5J1tlDdUseejBh1TB79DQNKGuxG7csEvmSSgaQCJuUfygtylWB1RjRdzRs1nHppZOdpX2B4XBc1KZm+NOpnGVffYYthVB1Z7EmJ+xp0vZUvY2xfVim5rr/qkJ7GHB50wZRIL7fgEklYzJBEL1ffcXj5L5x3R89iEh4Wng7e/7xqCLBfYnIkQjiSBUfBiy9urawUHwnr9gisVbz/v/+MVbKqhd8ESXgfkzf3/TeTW06wj0zRs9fKVwkxAIJcbjvkU4DYmUiic7O/NpAO/q1Kux+saSTvIUZfS6JCguv9vzM3ivf0Ef43Prex1+H9o9g9xGlVnKQsAAA=="}'`,
  },
  {
    templateName: 'RigDecodeMatrices',
    displayName: 'Decode Animation Data',
    functionName: 'rig.decodeMatrices',
    category: 'core',
    icon: { model: 'minecraft:daylight_detector', usage: 'internal' },
    hidden: true,
    description: 'Decodes compressed matrix or transform animation data.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.decodeMatrices","version":2,"code":"H4sIAAAAAAAA/91X30/bMBD+VyJPSAQC9Ad0LNIeKB3bJLYHYHuhqHIdJzU4dmQ7rF3V/33npNCk0JZ2Xcf21MY+3333fXfnZIi6XJI7jfzrIWIB8vNn5I1/fRSmgsAjVhEYgY2h8dga/tmVe6o0kwL5FS/3kG14KMAGP5yA1WHrrPO1eeUfVWp1j8g4kYIKo/1hG8VMUKJwaHySaiPjjsAxbcNZ2jcKQywiuVR+G71ptE7ffnjXRp6BLVhoUSID6pwIFmMDIJwWBG2j0Y3HDOaM+JXugymsesVQFlYnhtMcIhU3AjzgLOqZTkANJUYqCFfcBygW3PWwK3lgAzyg+9EDn2D8BPVZrXl82JygzuHSwGkxHEsRnDHrsQRadsNUE2tkn7RR7I6anpJp1Cvl5KUioIoDOGs48l4MKlJ4MM2jdqwuimoN2AChYn1HKgcOCh1KFTv4kWcr7v56MN+MAGwqjF/3WFBSQgsWhlR1aBRBKDQaeUhzaaDSINHZ9ZeIDuWFArTVBMuQV8oNrJtBYp/vsYKHhKcKc+SHmGvqIZnY9AoLwApRLFuFMxe5jwmS6ipIHmm01ToBZPpmaUAnJUUKwGqrALvHPKWnVowJKpFmzUxDDJl3MotnXY7tyg6rjQzSzJyMSp+k9N2G0E5CVaHeQmUdTtKrz02vyzsGRwU48sH5FQS0ucGujz5r5xMLAirsfCNji2AA2BmZnoAFZhu2ZMeukWLRfpB1zxfbMIRqlEF7bpRqaglUy03T/MAUr92BgUCAiMhMJNtML+6PZz1O1+QMz/PrfTbv367O9o4fiT/tYQVkFGm/BPJEdCWb48ymOSvwf7QO7S9ZBPNnRQR5Bcw4uQn5G4drFX9BOa0q+gLCm1jTxmF+9SzFd+ngP9ltcwX8Q3R//MkSy1l+wy9F+NTRDVDOs6G8wQov5XvOtDmnIjK9TeRq35SyDlgp3Wfv3S2Y5b3tLQi3PbnT3Z26Ozvn95tI9fEdbGaqJUynisLrpFVjNjhFEzBaAza2VgUqL27oRQJCK7gH2b+8UNy9qlt60StR5lxgEVGnwJfC5C67awP4zCBwAiZG1l3jF7wxgRtQP/+keJ3q375S9Qvt+x/rvipDDL4k+9vZcPcKpDF3p9gwu4WtWzsFd+uuu1OtHe+u7KD2uw6qLuhZOWoc12sH1UqlMmcynySgW5B9Fs2Vl3Cp6d/Qd/FUX/q+XlQy66XoZvQLnPlLWggTAAA="}'`,
  },
  {
    templateName: 'RigUpdateLocator',
    displayName: 'Update Locator',
    functionName: 'rig.updateLocator',
    category: 'locators',
    icon: { model: 'minecraft:compass', usage: 'internal' },
    hidden: true,
    description: 'Updates the stored location value for a rig locator.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.updateLocator","version":2,"code":"H4sIAAAAAAAA/+2WbU/bMBDHv0rkCYlKUQUtsC3SXsAKGtKexNikiaLItZ3UwrEr+1KKqn73nZOUJYV2BQoS0l41Ptt3P//vfO6UDJRhV45EF1MiOYnKMQmr34gkuWY4pDbFRbgGRFatxi9vGQvrpNEk2glLD8VESDgFOt+B1mnvJP56dB7t73S6ITPZyGihwUXTPsmkFszSBCKWOzBZrGkm+rhXTMBSjMWMMjbqkzcHvY9vj9/3SQg4hYafI4wigs+GUTC2T2aXoQSqJIt2BvM1aA3rMTxPnBkuFIZoBEco6hx6r1sxsme5mA6M4t7tHOZ6iJ5w8R3Ik87Ru72jv5CHWmZIyYOepJnR/ER6jw1UM0hyx/wiP3Jg5ZWAoTV5OmycJMw1F1YhnF84C9eGSi29WZTNBTAUAQpukU15CTGNwZiqXASJsQENrEzLCWPbmyG+nCFqriHqhpI31HdaJomwsUhTDEVms5A4ZQDLCo+5vNhGOhaqVm2+dHwNcrTBzch/wwRwMFK5pYpECVVOhMSM/GlrBi4cs7Kw4p5T7YBqJoLTXg1l9zEoRak9jeaLd9FE6TwGpcrl02Cqy9bE6a7EGagYaFrjMXNn5zYXHgdnUXQXfJKcC+37DatW8BuEl2yxI9WUOPBVVbkmWLLtvCjvipMUZPd1NpnEY2of1tvKDQuy+phbOLNdpLpVfkveald6u9JSjVptgxukP6RjpkhDrh0dC94oen+mWxF+UXs8kQ6cpwW8bIMc/Mav385r57OU4SX0fNhhGHpBnQsxq2xrY7PlcjCjwRp1jx4NlDMBudUrozJlnFg3rBOwoTSgw5qmvuWs3UVeKq27zbR+eI2yrPS3ukPqPLvrb0viCzHZfqja+L5ph89UFnZba/fF5wHotNbuhM8DsFsH2GvW2I+hTOBQqV5xO9Hm/hfdBiTfW7/olr9+3yWw4e3zd2ag/At2iK2eLKZwPntPuu68hUt2vkDeHyro/G/nPx7D118v+5uol9/0+gWr5XL2Bz6ka/0eDgAA"}'`,
  },
  {
    templateName: 'RigUpdateCamera',
    displayName: 'Update Camera',
    functionName: 'rig.updateCamera',
    category: 'cameras',
    icon: { model: 'minecraft:spyglass', usage: 'internal' },
    hidden: true,
    description:
      'Updates the stored location value for a rig camera and teleports its camera entity.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.updateCamera","version":2,"code":"H4sIAAAAAAAA/+1XbW/bNhD+KwSHAjUgBHlrtwnYhyROsGJYV7TJgKEOBJqkbK4UKZDHNIbh/76jZLuSY3l24mYtsA+GxePx7rlX8qZ0qC3/5Gn6cUqVoGm9psn8P6V5MByXzI2QCXlAFnNu/IqUO+m8soamh0ktodpIqGDAFieQOu1fZW/Pr9NXh8cnCbdFaY004NPpgBbKSO5YDikPHmyRGVbIAZ6V9+AY6uJWW5cO6A+v+xc/Xv48oAngFhJuStQiyQXyOzags9tEAdOKp4fDBQtSk6aKCCcrrJAaNTQ3fDkZaeY9Sm+SUXPE8nE6tFpEuQswn8coCpkfgLw6Pv/p9PwLyDOjCkQpSF+xwhpxpaLEFlY7zIPnkSmuPDj1ScLY2TAat0xJghHSaQQXGWfJ1qBGjk1W3eYJjCVBhzvEhtFmgGEkd0wHSXLrCCNOjQivfEuYEQSklqV14InC33wDg6hgcrAfg25naEkwkJ4kSrSjY1SeS5fJ0QhV0dksoV5bwKxDL3TnYmkyqRvJGDMrpqhAGkzK+A33gItSB8c0TXOmvUyoLaMzGgQhPXeqouKZN8YDM1ySN/0GlKPHQKlS8Wlofo8i2lCOHwOljujTsNSl2AZz8hgwi2Tro/ZK9hKWCVV7kTkLGrIqX9cKnvO1xR5VuDptAhcemHQ9R0LEAsoX0043mjbUGbBRA4RdykQ90SLcxWzy5FclhIw2Mj7nEBNErPhqJ26E+HUsl7loiqV6EKqyriNAK2DrGrrK0Wdut5ZeH1hxZVT5AndeVincq7+V6B3UeeRrQr3oHVhkV9FCz20VxmA8u5OiVcrRoKUH/mTu8l558BErYAsZBogH3/5x3bDOMY6tJaLDtspRCjpZNrPFuqLbGdwacFav8UYLynsJwZmNWrm2Xm6r1kvYUxBQYMOnsZFu3RufJ6hH7aD+8j06ZaO8zV1/bRN6ofDWu3+5m6/xQjce7+UiOelt3em/hvrj3ta9/WuoP+q1+m8ruz6MVQ5nWverqkSa/z/dnuzw0+3TrfvCe6eAj5c33nsL9WvzDBs8XQ3gYndNsB5cfx0nnyHqu7lz8b7+lwvwe8+VV/vIlb/Y528gU/6jd1II1XDyiFfSvt5EHt+7HDI7/PubN/6yGj5vbuK40WVOPaBm8zNPt2jNYNLZ+ltg+8qX1++a8wxCkTE6HyqPb8zGfVvx7N2ru9yv4hC2LPjfpCzJRXAOLSaN+l66cTGOdTqnu/IbR3fx/caCWJkTsP3sPibczv4BSCvDx4gTAAA="}'`,
  },
  {
    templateName: 'RigUpdateInteraction',
    displayName: 'Update Interaction',
    functionName: 'rig.updateInteraction',
    category: 'interactions',
    icon: { model: 'minecraft:tripwire_hook', usage: 'internal' },
    hidden: true,
    description:
      'Updates the stored location value for a rig interaction and teleports its entity.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.updateInteraction","version":2,"code":"H4sIAAAAAAAA/+1XbU/bMBD+K5EnJCpFiPdtkfYBKGhoGpt4mTRRFLmO03o4dmSfC6jqf985fUsKLaUUNqZ9QDR+uXvuuefOdpc0pWbXlkSXXSISEvW/STj4H5HUKYaf1LRwEa4Bng1W4y8/0uHGCq1ItB72LRQTIUko0OEOHO3Wj+KT/fNoZ31zK2Q6y7XiCmzUbZBMKM4MTSFizoLOYkUz3sC9/BYMRV9MS22iBnm3Wz94f/ixQULAKRy4yNELD44VcEMZIIwG6V2FAqgULFpvDtfhaFj24zHFmU64RDflCTAivxGGx22tr9FPeQ4xeFSX3aaWiTc+hHXTRnu4+B7co839D9v7Y7h7SmSINwnqgmZaJUfCW6wA1s3UWeYX+S+LeK45tI12rXYlntCphBuJ4PzCXjg3qJahd5ME2gDaPEDqDWLDvFPPZNCh0vEg1SaggRGtQIxZDqhKAuCS59qADQT+YTIF3K0tJ5yrHsbhFERboUgqCbJKpCk3MW+10BXp9UJipQZUH3IwXZO5irksidIrzEs1wTG4y/1vuAX8yKUzVJIopdLykOjch1saSLhlqBEorJNjZYEqhgqsl6BsLAKlUOPz0Hz1JqpQNhdiZZzo59IzVkwF1tZMWE0ZA22VcOmhwXPjuIeEs2jdBp9FknAPcoA2IskdBiHYZAMrMbLr1TUwTVDXa66ogRJWUqB7qBmKNO5Q87R22N8wQbH3u4Izq0Xaa/3fIqmtlbi3g9HxSG1N40bhA7ZMF2lxytIOTyqF4OMbEfKDmsNbYcF61IAF2HTgN558Oy/FiQ6wMD1ObEkMrSDnvJR9pU02nRamFRgtH+ClAuWUgzNqplcmteXzurUclpQONFji1LehuTvLa6d3o5reT2+Rnpn2ZndP5bL79lYEnh63q4uyjgeksnjOZeFWbe7e+bJANmtzd8uXBbJRBrJd1d5ZW6SwJ2W9qF5v6r8Yl0j99vxinH5ifhfA2qMj81RD/263h0cCmUzlcPaBtN07P6fsfIX8L0rs8F77yOH57+hnZxn6+Ulv/gL1/PF7l3PFU2GBW9ey7lgWX1sMYt389YZoOCwehRcX/vI/LbD+wzEevTfecH+YXkZH/nk0KqQvnOfBgTMGYw9KdTPi7XzwtJ5K0/SKKm0FpJJ7nZ0V2nmkP8+Q18QtHsv66Zf4q95vb1s5g2wSAAA="}'`,
  },
  {
    templateName: 'ApplyOffsetMatrix',
    displayName: 'Apply Offset Matrix',
    functionName: 'rig.applyOffsetMatrix',
    category: 'offsets',
    icon: { model: 'minecraft:amethyst_block', usage: 'runtime' },
    description: 'Applies the specified offset matrix to the selected rig node entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.applyOffsetMatrix","version":2,"code":"H4sIAAAAAAAA/+1YXU/jOBT9K5FXSFTKoqaUAnkbKOwgLTDadvZlOqrcxEmtceys7XTbrfrf9zppiz20VclkV7sSDwjij+Nzj++5tlmiCRPRN4XCL0tEYxRW38hf/w5RUvAIPrFMYRCM0SRbj4a/TMuMSEUFR2HbrxDKDh/FWOPNDGhd9u/HTzfD8KLdOfcjkeWCE65VuByhjHISSZzoMCqUFtmY44yMYC6Za4lhrUgwIcMR+qnXv728ux4hX0MXNHzIc7bwnpNEEe09Yi3pfIRWX32qMaNR2J5sBkKrby9kSI0zERMG69gdsLKeLpQel/HDSnYnsDC8viwngsUGfUPszykAwuBXhO87N1fdG4swpxnWJPb6FGeCx/fUIDqMxSQpVGQGmS8FMX0DSlIU6dQJyC94TCQDcmbgyj+aVCrxwpWQEuXpKfFUTiKaUKAnKkmzUlJPi6qbMBIZ8pKmHgfxPNhBqmH2WTMxfF0B+YLrsOPT2NkWxWmSEDkmaQpLodXKR4oJDUkHge9PxZyPCbNy0SQWNFfRVfkCvXqRm1ZGlYavnBUSMxQmmCniI5FrgLQaYqIiSctWmPRsC2XxCg7ymrCxxqlFTGzw7s0ihhN0h+hBeR9pHBNuHBith8QLCING33v0Ze1Ozyi5xkawWWfY+OTZjrqkt8vvNBnPsHyb46sJh0VWkVirzMnR+8eL7DVw0HN0NqFutfkV9nBA/yJ3fxQgpIlCw/qTQpuJT89DK26JI0hKAw8ejLRhnJdCr9OBC5ntlykSXEvB3qaTKXuv43ngM/BNvDGbAvq+R+Z55bXuvOudBr3W2dGi7U+uPpkRBlHKbYJ9IjKjqpxvqfhJUq77ZFKkOyK28qxTk8eHOPYGOY6I2hIZQknwfsesIN4jkSnlaR1C5zUJPcFhtKXykaZTBj+6Jolu7d1JcMH0lscASmFch8BFTQJ3UoqX1HgkSuGUeAO9YKQOjZ5rTWtaDVc5UL8RXUh+0MsRE1UdPcbMdWpeClPso2W90KA8I2GkNwQwOBk+f37oV2luPq1ttu3sRFe64EHdZble/Bfr1Y5L10u5AiN5QnoZ3JRe7gvuXeG9kL0XsvdC9o8UstJji/Ea/8fvcCdFYS4m5p1U9wqn5/o1boW49xb3C9G35UtwWO7vtnRui+u/rQCNmw9/DP3/HwVMCa+rQf3Uak4VOKsaeteY99QJ9JxaEbTsFho7n0a51tme11DBFZ6R+MceRCcUXtHzU3sJP2gd/RjdjQmvkelp++dd2J2WDX747Dya8LmNefj4ezPhrkP48LH2ZvALB/zwkXW0Gj0bs9cs4UuH8GUzhK9szKtmMK9tzOtmRQjajgpBU7Zzfdew8QLXeUEd6x2CP3fh67hwF2zXQW3YfoHrv6AhAwaOA4PvroC3kmBNzD+bEHT8DcyVDWtFFwAA"}'`,
  },
  {
    templateName: 'ApplyOffset',
    displayName: 'Apply Offset',
    functionName: 'rig.applyOffset',
    category: 'offsets',
    icon: { model: 'minecraft:amethyst_cluster', usage: 'runtime' },
    description:
      'Creates an offset matrix from TLSR values and\napplies it to the selected rig node entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.applyOffset","version":2,"code":"H4sIAAAAAAAA/81WXW/aMBT9K5b3aiFKu26LtIe1FK1St0mUPgGKTOIEr46NbKdrhvjvuzeENcmAtYxpkypRX18fn3vuh7OkM2Wie0eD8ZLKmAbrNWXVb0CTXEew5DYFJ/DxIqu84T+0PAjrpNE06LI1QrnBaMw935wA67I/CD9fjILX3d4pi0y2MFpo74LlhGZSi8jyxAdR7rzJQs0zMYGz4tFbDndFRhkbTOir8/7lm6t3E8o8bIHhw2KhCvIlSZzwE7qaMum5klHQnW08wMrqNyCbMDOxUHBBfQOu9PPC+TBSQEJYuKS+DQSQ0ng5MypG/A2nb3OABOdfuA56F2/PLmpctcy4FzHpS54ZHQ8kIjY4m1mSuwidcOW8lfdAypo8nTdCYrmOhVVADh1X7NmkUsuLJ0aXVsBdjnBNTCkhAYJWPpLEmoyMbm6H5IGrvPSI/y1VDomWQER64g3xc0GcUCJCOa1MiYaEEign6cGpcxyq0xVwzLUPekzGjVJxWiaJsKFIU7iKrlaMOmU8dADEt7svFjoUqtYYWOVghrC1U9yjL6O+WKBRSedhtVC55YoGCVdOMGoW6IUGb3NYx8JFVpZGODNqAGnjEWj8yEjByPdph/RFwnPlHSo47jKCf9NOjf7JIfSVSPzQ+CPwvwEkYp+gWhEw8m1HEIycNOLoHRIHVIgSfxbAbQXxG+lPgG+b8ukhlKHy50fSfohQRxH/bG8kMxV6ntZCMRsGA6SJQcB2QK8d+SjjWCAVHlUucQGBy6j9ONUSf45dW2GjPB2cG8X6faAlsW1PHGyGD9y+7JVbH2gXUTmU1gq6yFTp0OLZMyIFIvVMVym93eCSEVCEQX13d913pVq4BI8qNY1uRi1+ivd+X/yIHprZ1y0SNECGYq+QUP8qfPkHw1Yp1y/Sp/JBOlTNrcDNebsDd/8o3IrbGoQ7gPfPpu1FVY2VHYj7R8dWxPbg2IF81u6m8rPNiSoph9XTX2mpRpFe4XdAgR3yf1Xq7tG0EXS6+gF8tXFmkAsAAA=="}'`,
  },
  {
    templateName: 'RemoveOffset',
    displayName: 'Remove Offset',
    functionName: 'rig.removeOffset',
    category: 'offsets',
    icon: { model: 'minecraft:amethyst_shard', usage: 'runtime' },
    description: 'Removes the stored offset matrix from the selected rig node entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.removeOffset","version":2,"code":"H4sIAAAAAAAA/9VUUW/TMBD+K5bRJCZFVSmsgN9ouwIPwDQmXtYpcm0nsZbYxb6UVlX/O2enpelWpHWqkHhKfN/57rvPd7ei09KKe0/Z7YpqSVlzpsnmy2hWG4FH7nJ0Qh9Q1cYb/4JlrpzX1lDWTZoIEUio5MC3N9C6Go3Tr4MbdtHtvU6ErWbWKAOerSa00kYJxzNgovZgq9TwSk3wrlqA45hL2NI6NqEv+qPh28v3E5oAQmi4VpWdK/Ity7yCCV3fJRp4qQXrTrcuaE3aKQKdtLJSlZihDWBOKJYeUl9wJzFHG8T8gdHtampLGaJvKf0qMCA6P6I67g3evRnsqH4wuuKgJBlpXlkjxzpE3GNsp1ntRXAKJw9O3yMlZ+u82CsoqY1UrkRywXGdPJlU7vjyoXieQKEIyu6Qm41CEiTq9IJkzlYNqkolAnenc2JQO4JPp0Er3zlNCXdr5F4bYL1Ey71X8UZnmXKpynNMRdfrhPrSAnYb1v33HpyWKfC81YV2BtGBjnnpFQIBZvSzJ5+0lMqEFhcbF7nEBtTi4RDscvf6gfEmNkVROi5q2fQhjcwOzVJUbZluEh01VHPuWtWEAUHjWV1rSWIzI+iFnQVrUPXJQsECHsdtIu5CvIrl/tHno4JhHNSbKDFgGVg1o99jmwSff6wA4icvP0X8/1EgDOVzNXh+a51OFRybtOFxhB4HHy9M4xmGetmq4Lxt0XLvGJQ77zSL70vceydYMpf4yE6RSGm7ajC4KMi1+lkjVGEbtFfOVY1a/eDOH9CktXcuTrP0coPbngx5tB3Lob//6LtbaP8NN/HfWU8IAAA="}'`,
  },
  {
    templateName: 'RigComposeMatrix',
    displayName: 'Compose Matrix',
    functionName: 'rig.composeMatrix',
    category: 'offsets',
    icon: { model: 'minecraft:budding_amethyst', usage: 'internal' },
    hidden: true,
    description: 'Creates a transformation matrix from TLSR values.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.composeMatrix","version":2,"code":"H4sIAAAAAAAA/+2Z227bOBCGX0VgsUDdcgNLctNWd5umwRbItkCSu9gwaImyiVKil6TSuIbffYc+NJIPsiPRarJIEMQSD8OPMz9nLGWKBlyE3xUKbqeIRShY3CO8/AxQnKUh3BI5hEEwRtNkORquTMsdlYqJFAVtvLAw78AoIpqsZkDr9Pyi//XsJnjX9nwcimQsUppqFUy7KGEpDSWJdRBmSoukn5KEdmEuvdeSwFqh4EIGXfTq9PzT+88fuwhr6IKGT8aOos4/REt230WzHmaacBYG7cFqDLTi/BqGp5+IiHJYIt8xyKKIpcM+LK5HE6VhmXw3IBio2+lA8MjYX1H9GIFJGLxBe+GdfeicPdD+lbKEaBo554wkIo0umLFYYBaDOFOhGWTuFOzqO8BIkQ1HhS3hLI2o5ABnBs7wwVBDSSY5/0kKaymHODAqVbGQAAjBdJK5Q51YisS5uby+cu4Iz6g6sYPbmwFnlurAxywqxEClLI6p7NPhEJZCsxlGigsN4oI97pbcOO1TntOcERA0Gxnqydhc3hEJN2OeScJREBOuKEZibDaba4ioCiWbt8KcK6oyrnMQbhUI/QDBmdJlFFpmGxA3JjB8HhWYmgptDN3eY2eCnZ+9E+ecxgQolaOFc9vGjvntneSgvSrQvB70JY21I4XegY2dHzvIseMW4P0q8Koe/HVION3vaxdY13E7VXBlPdwrNhzZcfa7UvoB72syzOGLB4lmxl+mN0BflPM3iyJqSEi4HBFNYK8sXC8rOZGemqSwNI0kG56Ei9S+yOxoTratPLG4vzjajyhQiwlbjqkKxTIMKT0496RZsmnNL2QNs7VfvriEGF+zn/TzvxmE15Br2OIgmwft67eb3F4lCSGfGutQKUIwBT6fO3YplxTy9W7XKKqfpG/aB2fUvdPLc9ve6X4xMotqaOJTGoOQgy4PDYI1fXKrMej8r/Rp1zdPSZ+Pnu4WqtHzkbd6Sb8N+catJ2+3nrzdZ5p+5Uv6bcg3L+n3cHnbi2FiNYZ/JESPXi//Mnj2v3+tsNt6s2hx/1x8em+WfRx7rfx1a3OA38pft3aakjlTcpspmTMl56Zab9dAvZX1DQp3H2ZnO+YGg1uEfLsxoLMP0j8I0t+0XYT0DoT0t3myU9wF/NQ7u43JZl88yrfakGi2aDuP6VbSdgOy8YoM5dp212VTIWc/Ddns3ar3m3KN95hj7DYjmira9tZ92apXq5fGNKx28Cu8CvrbF9hynzVW67YckzzolohUzq5Wq51XZCg/Ju7Rql35u9PfKZtj1jqLomm42lmTTb1qd/o8ZVOz1h0z1xyz2lUVjfVq975GtfPyhj40qr+9Piv/hnDMJ7u10JYfk0PLSM1aV+WYeNu9abnafXyysjlmtbMmmuPWumPKpl61c62/SmpGN7Yf7awlG4vFzqJqrJc7t8q7pFW98wuWar4Sdis8ZxbmV3i8LMyv8JxR+IfP6e6X0r3ZfyKGj94OKAAA"}'`,
  },
  {
    templateName: 'RigConvertDisplayData',
    displayName: 'Convert Display Data',
    functionName: 'rig.convertDisplayData',
    category: 'core',
    icon: { model: 'minecraft:repeater', usage: 'internal' },
    hidden: true,
    description: 'Converts display data into the rig helper format.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.convertDisplayData","version":2,"code":"H4sIAAAAAAAA/+1ZXW/aMBT9K5GnSp0UTf3YZ6Q9rKXVpk172bSXUkXGvgQLY2e20y5C/Pddm9AGCrRA1lGVJ4g/7j0+9/jEmCHpSM36liQXQyI4ScbPJK4+E9ItFMNHajIchGMcDKrR+M23XIGxQiuSHMTjCKEjJpw6OpmBrcPWefr95Gfy5uDoOGZ6kGsFytlk2CYDoYAZ2nUJK6zTg1TRAbRxLvxxhmIupqU2SZu8eNs6fXf2oU1ih13YcKoVpndRS9hc0jJqYc42GV3GwlEpWHLQmYzE1rieyaNKB5qDxET1DgM5UAcGk9SbEYCHdDHsaMl93Amm6x6GwsF3sJ4fnbx/fXKL9ZMSAwzMESwdaMXPhY84hVV3uoVlfpB/ss6IPrie0UXWm1pKXCgORiI4P3AUPxhUZmh5hz0b8Yo+X7JIKKcj14PIiCzqgczBRF1tEPurZuBejhBnoVxyHAs+xb1VotsFk0KWYSoyGsXESu1QWrjGxYLLVQqypjgvH2xm4+UB96rAblfmvvmKGnzIZWGoJEmXSgsx0bnDkLUGDpYZEVpxzukkVKCoBuxwHWB8Cg8XzK0MqDUN42gpjI5MHc1qOPQkzE9TgEeCvQn5YqPPgnNQfruzagQvEbRgs4ZQS/3WF7QKTVAzryreqz05RhovcBcLLh0XZAWDGU+YIVWovHBfobTYZZkO1HrJPVhF7o+7G9X2KNfXKZXuwUWfHwcgrbbGTLDlpZsbrENZP8NYiqdhY6cm69QiHq8eMbhh5QK1SK9Xj5RJfS1UNrPIN0EjN6I6Nd5ivwnrHkMZunD/ThqNyaJZSWwmh/BeTIM/NSGGbRHCjTEFw11LCetaz3JtrC3bo3l0hvU9Hp0379eFhK6McXwGawBiH8pGK31FZXhhNldlvpS7mfqea3NGWe9MOVPW2DO4+SFsPzxSIq+onTy8xasTRkXnQrpFd8s32NIyHk5z5JN/phb3zQoMKTzfbtWWWdlq98CLYr9WgXgPIewjdS9fbibRe0Q/o9EfELL/CpOWVYBJbeGhJQA8AzdWz8b0voG9zH+L4/G55xRYm2qcYQRfIvSP28fHcjNbg5AJC+ktM5sduJz/wbNQuzfCPftd4K+uZ2UgNe2NYf9/z3jaLNp+uX0c4sqd0XIOh9PB+iLfwLw3NPvt9WcPcJEX7cx5Z87P15x3xrLRXVK/3NnKzlZ2p5WdqTRXXX/7euc2+DkbygJCVg4Y/pF7fEd5Erthy2xvnevEp3FBdu/4ya3v5egvJ8MOz+UhAAA="}'`,
  },
  {
    templateName: 'RigSetTextDisplayData',
    displayName: 'Set Text Display Data',
    functionName: 'rig.setTextDisplayData',
    category: 'core',
    icon: { model: 'minecraft:comparator', usage: 'internal' },
    hidden: true,
    description: 'Applies text display data to the selected entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.setTextDisplayData","version":2,"code":"H4sIAAAAAAAA/+1aYW/iNhj+K1FOk65TVnHc2m2R9oGWdTfd9TYJtH04qsg4L4lVx0a2c70I8d/32gRIgLRcgVtb1g8tduzXj5/3eV6D6cQfcklvtR9+mvgs9sNZ2w/Kv6E/ygXFJlEJDsIxBrJyNL6yPZ9BaSaFH7aCWQT3IPBjYsh8BvZOulfRx4t+eNZqvw2ozMZSgDA6nAz8jAmgioxMSHNtZBYJksEA58IXowiuRSWXKhz4r867lz/99svADww+wo4eGK+PL70u02NOCq+Liw786U3ADOGMhq3hfCj2BtWlLKwokzFwXKmGAbERRYxUuE71AWKwqD5NhpLHNvIc1l2KwXDwGtyr9sXPP14s4XYEy4iBGOGSTIr4itmINbRyOMo1tYNsSxvFbsGkSuZJWttMkIsYFEdwduA02BpUokhRQTQecwbas00vLkm0mfOM9EwKngYO1ELGZDGDQ0/3A/hmikhzYcK3AYtr/GvBRiNQESQJLuVPp4GvuTSoL9xls+rGIgJekZ3VEHa7ZuCbYuxajBpsjXmuCPfDEeEaAl+ODYaqdMSgqWKuFydZTVVgvLkXxpBHhiQVHHIepq9ysEjwaej/ob13LI5BWGvRckRcIGhGV823XLp9bnkrQ/uKJacajNV/Kf8Z0qDByWwUfSbq67w8m7CZU02lI9XmdOs0mS9mPaAVSY1hu8sFLV1M2jui30NR2ZsiFHVmQ6GHMKkhEu3YLDMtpMqaqUDa9sSFg75PLr5Do6nite115jnZg/SurKwX2vuLKA3eB0gILbxLWxbwN0q+KkU35poJdg1akwQ2cFeR5dljceWcL2B1OJd3WGj6JNkBynldO2uTGyXh6lsRlTP/W2FsW0RECooZr2cKXk9fvywI/RmIzXvcQwI/Sk+PCXWLzzC50/hvwnPwrkElTCS74FrJ5sp0gzkCa/2eO6Tc3HsKBOVy5oJtKsTTLZY2QnTHYpN+05K5gz9Enq1vo1rnlls6qXGzMfkfcPA/bvvHqgCJlsNcvJj0l/vZIvd/ljs/1szjm+5EPNN3SjPsh3qr5KKfNFPz60Gk3XwyXmJUUPVjsWMxZvhg05HYKelpQoWcMjLksDPhDx+vcyjH6TGdkljePVOTleAP5bJZ+CdkM1SsM0XNZ705CWvKXjzZn8uaGH/YZgswR+ozgKi8KHquZqvs4GCOW67xhG3XA/hhycS60gH6qcr367v7yN/CfAtIx+m+IW4sQfZEHLmb4a1vmR6KRvg4rV6Xth95tYCu9zqi8Kz15zK7TIHeetcyBn9jjdDr1DcroTptX7Xl/3zvlm/OvTKNzyThO1TXB0v/aspOtlbA5k/cGTHp64YFXBZPvn/Tat1zyrjaebGYdODaCfbO+siN+YRvdb61fFun7bMXKc195+BVy/288GJx6PErSaKE8+jr/xXiUSVk/Sve30GAYrT2Le/N9F97Ph5fvCEAAA=="}'`,
  },
  {
    templateName: 'RigSetItemDisplayData',
    displayName: 'Set Item Display Data',
    functionName: 'rig.setItemDisplayData',
    category: 'core',
    icon: { model: 'minecraft:comparator', usage: 'internal' },
    hidden: true,
    description: 'Applies item display data to the selected entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.setItemDisplayData","version":2,"code":"H4sIAAAAAAAA/+VYUU/bMBD+K5GnSUOKECsb2yLtYVAo1TReivZCUeQ619TCsTPbAaqq/31nN22TdekKaxGIJ/D5fPf5u+98bSdkIBS7MSS6mhCekGi2JmH5NyLDQjJcUp2iE/pYyEpv/M9ZbkEbriSJDsJZBL8RkoRaOj+B1kn7LL44vow+HrQOQ6ayXEmQ1kSTPsm4BKbp0EasMFZlsaQZ9PEs3FtNMRdTQumoT94ctU8+nX7pk9DiFhp6YIMuxg/a3OSCjoM2Ju2T6XXILRWcRQeDuStaw2oqByvOVAICM9UwIDaqqVUa81Q3EINDdTUZKJG4yHNYdyMMhs4rcM9ax58/HC/hfpM8oxYShEszJZMz7iLW0KrBsDDMObmVsZrfgB1pVaSj2mXCQiagBYJzjtNwY1CppuMKojwXHEzg2AiSkkRXucCqwI4gMCCAOchYLG7RdX87gK+niLSQNjoMeVLj30g+HIKOIU0xFZlOQ2KEsqgvvGWz6nIZg6jIzmkIzX4ZEjvO/Yozi6tcFJoKEg2pMBASlVsMVTEkYJjm3oqHnKYqMN6vhTEQsaVpBYeah7nUBTgkuBuRrgnOeZKAdK3FSo9kjKA5+7P5lqlbR463MjTRPN03YJ3+S/nPkIYNncyH8S3VD+vl2YG/c2qY8qS6mm5cJntvVwN67yrD7pYLWtpYtHNqvsO4cjdNGerMhcIewqJGSLRns6y0VDprpgJp2xIX5WP3KC4eQe568W1CbqtObges4/cnFajORr5884/j8tTuWatB7Jbq7s4OWUwOruA9/zQ5n3WyYEIZ2FQXz7dF/KSK/SVeZqNULrBNXt6iNPX4nbOGyxR7zSR93YnKm5/9C/ycs3j2fziEweWMhBWB+91yswkTcsvpQMB2iF8ZLWsxvc7OS4W6i/2npyftvP8Q4z8bZXmlveZntxRAB31P/O1fqwAUummeQNyghAcH9J8ym0fyYh6f/irQ88kUtb76r6DQrr5cpi90wM7R72q6lvGf0WhFjfpROJ+unQUDC0g9sEvr9mZqI9fNA7WGZJcPKaNCxA//1eZRLbb6bbQDEjRntS+k19PfbvUYB2cSAAA="}'`,
  },
  {
    templateName: 'RigSetBlockDisplayData',
    displayName: 'Set Block Display Data',
    functionName: 'rig.setBlockDisplayData',
    category: 'core',
    icon: { model: 'minecraft:comparator', usage: 'internal' },
    hidden: true,
    description: 'Applies block display data to the selected entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.setBlockDisplayData","version":2,"code":"H4sIAAAAAAAA/+VXbU/bMBD+K5GnSUOyECt7jbQPK4UyTdoX0L5QFLnONbVw7Mx2gKrqf9/ZTduEkq68bhOfWp/P5+eee852pmQoNb+wJD6bEpGSeD4mtPqNyahUHIfMZOiEPg7yyhv/ecslGCu0IvEenUcIE5SkzLHFCrROe0fJj+5p/H6vs0+5zgutQDkbTwckFwq4YSMX89I6nSeK5TDAtXDtDMO9uJbaxAPy6kPv4OPh5wGhDqfQcAIu6nqgUU/YQrJJ1MNdB2R2ToVjUvB4b7jwRSut7+VxJblOQeJWDRAIjhnmtMGN6hMIwsM6mw61TH3kBa6rMQZD5zW8R53up3fdFd6vSuTMQYpwWa5VeiR8xAZaPRyVlnsnP7LOiAtwY6PLbNxIhpYqBSMRnHec0a1BZYZNaoiKQgqwUSh3lFYs+tpFTkduDJEFCdxjxnIJh767j4P4fIZQS+XifSrSRgGsEqMRmASyDLcisxklVmqHCsM023VXqARkTXheRWgOQ0rcpAgjwR2OClkaJkk8YtICJbpwGKpmSMFyI4IVF3lR1WC83QhjKBPHshoOvQhzakrwSHA2Jt9sdCzSFJRvLl55pBMELfjN9ltt3fngeatCEyOyXQsudEDVAHOotKWZxSi5ZOZu7TxfcDupluvAqi/q1nVy12494BxhnWOf55KYHpbtmNnvMKklZxhHpflY2EZY1hipDnxWtVba5O1cIHGPRMYi8r3YuAe9m/W3Fb2dJr19cJ7hn0yiQlsZCwfAJKlW/WXebk3zNUI0kzfeSkP0xDo8mOxOu7K6VeN0KzAOswKvpZNw7nmnTYrjUlvYVnL/bvtlUl8l4YZ41h58gKL+WP9VSjsNbm7kFIrfR9+DkP1LFYBGNyNSSFqUcOeA4SJtP3GWx83hrxI9n01Rm6v/Agrt6ytU9p9etQv0T3VpVPE33BdfnuQ0a380okbZUK7ejf0lA0tI+BW0sraBQTpFCPRwrteeo7cjecqDlDMpk7t/mt6rxdYf3H1QYARvPLnPZ78BRnGqw0wPAAA="}'`,
  },
  {
    templateName: 'RigSetGenericDisplayData',
    displayName: 'Set Generic Display Data',
    functionName: 'rig.setGenericDisplayData',
    category: 'core',
    icon: { model: 'minecraft:comparator', usage: 'internal' },
    hidden: true,
    description: 'Applies generic display data to the selected entities.',
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §brig.setGenericDisplayData","version":2,"code":"H4sIAAAAAAAA/+1ZbW/bNhD+KwKHAc0gFE66dq2AfajjZh2K7sMS9EsdCBR5lohQpEdSSVTD/31HWY7l+CVuLQd14k82qePxuXvuTfaIJFKzK0uiryMiOIkmaxLWnxEZFIrhkpoUhVDGQV5L4ze/cw3GCq1I1AknGqoHIeHU0ekJ3B31zuJ/uhfR687Jq5DpfKgVKGejUZ/kQgEzdOAiVlin81jRHPp4Fm6doXgX01KbqE9+edM7/ePDuz4JHT7CjXNwwV+gwAgW9IQdSloGPby3T8aXoXBUChZ1kqk07obN2zyyONccJF42BwPhUUOdNnhV8wHC8MC+jhItudc8RXaToTIUXkB8dtJ9+3t3hvi9Ejl1wBEuzbXiZ8JrnEOrk0FhmRfyK+uMuAKXGV2k2ZwxYaE4GIngvOA43BhUamjZQDQcSgE2SGs/8tqPnr/A6cBlEFiQwDxqpEw4lH7ZDubLMYItlItehYLPUWCVGAzAxJCmeBUZj0NipXYYZWjo6tgbqhhkI/h8JOF2tQyJK4fVSjCHq6EsDJUkGlBpISR66FBVY4ODZUZUu3jIh1UDxvFaGImMHU0bOPRUzYUpwCPBpxH52wYfBeegfIKxWoKXCFqw+yk4u/rkjfdbrZoYkb604OosqJNgAjZckdJiEF9T831JPTmw3K2W6cqvntaNmXK3blHhtYCb2FCVwpyrvbl3/ukhex+p/QRlw0JDGQacV4j5hOxG6PHKrTXlSpt8tUOqqC7j+orv8osq8kUzfkWFpnzhd8OZSUdzvrlnU0XbF5T9t7LeR4hJwRtyXuWel1tnLpPawqb2/rwBkAgpE00Nf1T+MX9acsgMf5teacbT3Q1Hq130505CfXVROxO3wO+qWneKMLjwzl8M827DSatwoXcFTSS04vqF2rkO0fNMPJtRrn2h4qKwG/e5dapwCACVuqzZuX6waWK6B+9VGficn0bZaQbsKviM0xtZWhzsotvXhcHsWFtF5cD1j3MtZVBTuCdk73KCmKPraGPql+vFl4/sxRLtUwaPfjvudNa0lrpgnlendlwtAcfwZ52O+zz3thm1GJJPMCLb9v7xUy4Nu5bfm2qR4At/5hRYG0/AbtW/G9rsVXkY1Q5sH4a1rdrefcK2ndeWq0b2Hi7E3Tv5feqKe5qL+zyqPU7MLqh+SlH7SPTcy/snU1AO012tUKOYERziGTfbtfzqv6y5Tr9Qqb5QWcCH/wqUfLR8eCC8ngHTrJCoJI2t+AZxBt707ZieU3gj+OGX1wPph6m+nRa86OYW2/CSoHi4F59ODp3jmX2ak/Y3NfdtwO8cAvRnoGGnVeThX8V3yMKO5C/H/wNW9f+ZlCgAAA=="}'`,
  },
];
