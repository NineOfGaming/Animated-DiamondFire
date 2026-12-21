import type { DFTemplateLibraryDefinition } from './helperDefinitions';

export const DF_EXAMPLE_DEFINITIONS: readonly DFTemplateLibraryDefinition[] = [
  {
    templateName: 'ExampleRigOnce',
    displayName: 'Play Once',
    functionName: 'example.rig.once',
    description:
      'Plays one complete animation on an existing rig instance.\nAdvances one frame per tick.',
    icon: { model: 'minecraft:lime_dye', usage: 'runtime' },
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §bexample.rig.once","version":2,"code":"H4sIAAAAAAAA/8VW224aMRD9FctVpUZaIULStN23pBQ1D72oStWHEK2MPbtY8dor20tBiH/veLnEGy5NSKU+gcfj4+OZcwbmdKQMv3c0vZ1TKWi6XNNk9ZnSvNYcl8wWmIQ5HspVNn4LkQlYJ42maTdZIjQbCRXMs/UJjM77g+zr1U36tts7S7gpK6NBe5fOh7SUGrhluU957bwpM81KGOJZmHrL8C5ulLHpkL666H989+nDkCYetzDwXbEZ+aY5Zi/uEumZkjztjtbbGE1i+EAlK40AhejxhpIlZGKGMK18vDXwuJ2PjBIBd03k9xihMHmL4KB39f786oHgpZYl8yBIX7LSaDGQ9jFXM8prx0NSWDlv5T34sTV1MW49Jam1AKuQXEhcJE8mVVg2a5fMESw+CU1Q4IGwhiT2EMO4IDCVzktdECsLIrXzDCvc+b+0L8UksFgyzy0KhFRgiZf8/h8xu1sgpVr7tJdI0VKH0zLPwWZQFHgVXSwS6pTxqHh8zn4fVDoDFRkhqDrYQ2DMz6rw3U89LipVW6ZomjPlIKGmCr2IAgIct7KJ4pnrVUPIdT+icnoMlcYKL2PzJUC0qfSOobLR4MvoXG6k3OA+kDo7SGqkMs+KiJVZAw7CLYETbmPtHfkshYDAkvFVipjhXZI/nplRQS6CuFbYFKYs+K6D5uoY7CNtmO0avRYqYP55w3fC7HZxG79g2HHTVDZo/sky1nW5jdh9svR2Egpvf407bxoFnnRC95eBjQ5OOgp04ccR7Vo7NgHRkloo7KYT5AfTBZCoopZxNH8ggIOX4wnsLEQaW5V4bws4Uyp7/k/gzkc3xj+qBTvh1ubdg3hEV2IP7kE97O1jxHfYmDvFdxodP4+tFWS1fMQBV3GjvTXqeQ39K4/DDdw/X25k+Pe1ni83+D+E/NTSx/PlF2vWj/lvzZf2gUMe4Mosh1rbBHeLP6oXW/sPCgAA"}'`,
  },
  {
    templateName: 'ExampleRigLoop',
    displayName: 'Loop Animation',
    functionName: 'example.rig.loop',
    description:
      'Loops an animation on an existing rig instance in a separate process.',
    icon: { model: 'minecraft:repeater', usage: 'runtime' },
    codetemplateData: `'{"author":"NineOfGaming","name":"§a§lProcess §2» §aexample.rig.loop","version":2,"code":"H4sIAAAAAAAA/9VWYU/bMBD9K5b3cREqhbEtKkhAVw1pm6aNiQ8URa5zTT0cO7Id1qrrf985aWkCTYDSL5MqJT6fn9+z7146pyOp+a2l4fWcipiG5ZgGy2dIM6M5WIsRZhLMwzQH6XIBvvnIHRgrtKJhJyhBiomAxsyx1QqMzvuD6NvZZfiu0z0IuE4zrUA5G86HNBUKuGFjF/LcOp1GiqUwxLUwdYbhXlxLbcIhfXPUP3//6eOQBg6nMPBF64ycKpEyhxSGdHETCMek4GFntMrBaFDdw/OJUh2DxC2qEwYyYA4MwlfDuLUncz0faRl73BWbPxOEwuRHLAfdsw+HZ2uWJUGISV+wVKt4IDxijasejXPLfZIfWWfELbiJ0XkyqUkJchWDkUjOJy6CZ5NKDJvVz80SpvC3PDui/YDAVFgnVEKMSIhQ1jHFAV8IIxYyZpAhWRbF3m4k3CyQe65c2A1EXLsPq8R4DCaCJMGt6GIRUCu1w0JD3c3ll6kIZKX+fDH5qowx5maZf3dTh4NM5oZJGo6ZtBBQnflzqARisNyIIoprLlaHcdGvUNnfhkpRfK9j89VD1Kl0t6Fyf/+vo3PfgqTAXZM62IZUJtkMa3BN6Y6ZF1M618oZLQmuFWwkAQGUdh6tZyA+2Sc93xInx6RXtMzJd9yU9GJmbqNi4i8p8joP8346nVUEHrYKHMnIsaSiUK/oDTxnrxCnsbgs+SziGPw1ML5MiWd4HoJvsOPKpR/5BlrCU5iyNJOwh827J7XnGTQYuwUJ3EV69HuDt3vEexY/wIJrA3JReT0v+EKUCx7c+tj4Jwrjurh07xDPbnqVp48RO7VGrak6blZUfgZ2IGhdxruTtN8s6Woiiiq3+eh0k0zDOBqyh8TPD8f1WIxQ6ful7sZz4UzKaJwrvoOjKcx4q1PZCLcy1AbEdpPeiFj1xQbUdr/dpsTbzfLJejisWoG3gFIE/J/N21Lpb1u6l5e2/zJJTxJo59/s8pfC/71eufylSIH8UsJVXf6KFeOH/B9ZfH1BW1tzqctPS72vbxb/AItjddDwCwAA"}'`,
  },
  {
    templateName: 'ExampleRigSequence',
    displayName: 'Play Sequence',
    functionName: 'example.rig.sequence',
    description:
      'Plays animations in order on an existing rig instance.',
    icon: { model: 'minecraft:paper', usage: 'runtime' },
    codetemplateData: `'{"author":"NineOfGaming","name":"§b§lFunction §3» §bexample.rig.sequence","version":2,"code":"H4sIAAAAAAAA/7VWYW/aMBD9K5anSasUIUq7bsu3thSt0jZNbad9KFVknEuw6tiZ7bQgxH/fOSQjFMiAdZ/AZ9/d873nBzM6kpo/Whrez6iIabhY06D6DGlSKI5LZlI8hGccZNVp/OYjT2Cs0IqG3WBRodwIaMwcqzMwOusPom8Xd+H7bu8k4DrLtQLlbDgb0kwo4IYlLuSFdTqLFMtgiLkwcYZhL66lNuGQvjnrX364+jSkgcMtDHyXbEpu4VcBimPG/CEQjknBw+6oPoLRoNnCw4kyHYPEDs2NnOVgsHQzhm09kPvZSMvYF62RPI+xDh5eQzjoXXw8vVgiPFciYw5i0hcs0yoeCPMSqB4lheX+kF9ZZ8QjuLHRRTpeuUdQqBiMRHD+4DzYGVRq2HR1ZpawEhfyZolQRBusTLTCMIGJsE6olBiR4p51DGfbeR3MD3MEWygX9gIRr0zfKpEkYCJIU2xF5/OAWqkdqgovul1ruYpANsTmleMlGGPMTXP/3U0cLnJZGCZpmDBpIaA693dvBGKw3IgyijnX1bXJdb8B5fgQKKXU/g3NV19iFUrvEChLzpd4JJK9N6AvmER0shQR8R3ILcpAoU0sYZ60whzJyLG0gVPXDQa+qweJ28iGJZ9FHIPyPsSrI/EUewr+0qkaIzrzcqtqU5iwLJfQQVF3bGUYtES3yfQM5MDcfrb3xEzLyHHLcl2NXMHOAm+vareXbRfr9tHfmWI5+XMp9TMp6b4cM5WCbVIw0OaK8fH63NZIWEtZTt4wjtbhkaAzckxBKCXTlUDrkv+dqsT4zwNpUkW2XrG7Mx0bAXmpvsWdd6WFHHU864vAH/6POhJU6sYN2IWy7AniFa9YoYDceCLJK1LAmZTR/v8TNl66dO7Xeym1+x70SA590e3mfIj42n10o/iOG+mnTSf0slpcosUAuVbOaLkfoX/F0U5giycJ/xe1NqU7gb81P5RwTS/6ycr1S/zbnahMaHsDXOrFb9CWR7BzxsP8N4Tc3RpmCwAA"}'`,
  },
];
