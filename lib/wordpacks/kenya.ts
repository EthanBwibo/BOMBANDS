import type { WordPack } from './index'

const words = (list: string) => list.trim().split(/\s+/).map((word) => ({ word }))

export const KENYA_PACK: WordPack = {
  id: 'kenya',
  label: 'Kenya',
  categories: [
    {
      name: 'Nairobi Places',
      words: words(`
        KAREN LANGATA KILIMANI KILELESHWA WESTLANDS PARKLANDS EASTLEIGH KIBERA
        BURUBURU DONHOLM EMBAKASI RUNDA MUTHAIGA LAVINGTON KASARANI UMOJA
        KAWANGWARE GIGIRI KAYOLE ROYSAMBU KANGEMI DAGORETTI MADARAKA PANGANI
      `),
    },
    {
      name: 'Kenyan Food',
      words: words(`
        UGALI SUKUMA CHAPATI MANDAZI PILAU GITHERI MUKIMO MATOKE SAMOSA BHAJIA
        MUTURA KACHUMBARI OMENA TILAPIA CHAI MAHAMRI NDENGU IRIO MSHIKAKI WALI
      `),
    },
    {
      name: 'Swahili Words',
      words: [
        { word: 'JAMBO', clue: 'hello' },
        { word: 'RAFIKI', clue: 'friend' },
        { word: 'ASANTE', clue: 'thank you' },
        { word: 'KARIBU', clue: 'welcome' },
        { word: 'HABARI', clue: 'news; "how are you?"' },
        { word: 'SAFARI', clue: 'journey' },
        { word: 'CHAKULA', clue: 'food' },
        { word: 'MAJI', clue: 'water' },
        { word: 'NYUMBA', clue: 'house' },
        { word: 'SHULE', clue: 'school' },
        { word: 'MTOTO', clue: 'child' },
        { word: 'PESA', clue: 'money' },
        { word: 'KESHO', clue: 'tomorrow' },
        { word: 'POLEPOLE', clue: 'slowly' },
        { word: 'HARAKA', clue: 'hurry' },
        { word: 'UPENDO', clue: 'love' },
        { word: 'AMANI', clue: 'peace' },
        { word: 'FURAHA', clue: 'joy' },
        { word: 'HAPANA', clue: 'no' },
        { word: 'KITABU', clue: 'book' },
        { word: 'MVUA', clue: 'rain' },
        { word: 'MLIMA', clue: 'mountain' },
        { word: 'ZIWA', clue: 'lake' },
        { word: 'BAHARI', clue: 'sea' },
      ],
    },
    {
      name: 'Kenyan Wildlife',
      words: words(`
        LION LEOPARD CHEETAH ELEPHANT BUFFALO RHINO GIRAFFE ZEBRA HIPPO HYENA
        WILDEBEEST IMPALA GAZELLE FLAMINGO OSTRICH WARTHOG CROCODILE BABOON
        ELAND ORYX TOPI BONGO PANGOLIN HORNBILL
      `),
    },
    {
      name: 'Kenyan Towns',
      words: words(`
        NAIROBI MOMBASA KISUMU NAKURU ELDORET THIKA MALINDI LAMU NAIVASHA
        NANYUKI KITALE GARISSA MACHAKOS NYERI KERICHO KAKAMEGA MERU EMBU
      `),
    },
  ],
}
