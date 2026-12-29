export type Theme = { name: string; words: string[] }

// Each theme needs at least 14 words (Hard) and at least 8 of 8 letters or fewer (Easy).
export const THEMES: Theme[] = [
  { name: 'Git & GitHub', words: ['BRANCH', 'COMMIT', 'MERGE', 'REBASE', 'SQUASH', 'ORIGIN', 'REMOTE', 'CLONE', 'FETCH', 'PULL', 'PUSH', 'STASH', 'HEAD', 'MAIN', 'ISSUE', 'REVIEW', 'FORK', 'TAG'] },
  { name: 'Web Development', words: ['HTML', 'STYLES', 'SCRIPT', 'REACT', 'SERVER', 'CLIENT', 'BROWSER', 'DOMAIN', 'ROUTER', 'BUTTON', 'LAYOUT', 'DEPLOY', 'CACHE', 'COOKIE', 'FORMS', 'PIXEL', 'FONTS', 'HOOKS'] },
  { name: 'Wild Animals', words: ['LION', 'TIGER', 'ZEBRA', 'GIRAFFE', 'HIPPO', 'RHINO', 'CHEETAH', 'LEOPARD', 'HYENA', 'BUFFALO', 'GAZELLE', 'MONKEY', 'GORILLA', 'EAGLE', 'OSTRICH', 'CROCODILE', 'ELEPHANT', 'JACKAL'] },
  { name: 'Fruits', words: ['MANGO', 'BANANA', 'ORANGE', 'LEMON', 'GRAPE', 'APPLE', 'PAPAYA', 'GUAVA', 'MELON', 'PEACH', 'PLUM', 'CHERRY', 'KIWI', 'LIME', 'COCONUT', 'AVOCADO', 'PASSION', 'PEAR'] },
  { name: 'Space', words: ['PLANET', 'STAR', 'COMET', 'GALAXY', 'ORBIT', 'ROCKET', 'MOON', 'SATURN', 'MARS', 'VENUS', 'METEOR', 'NEBULA', 'ECLIPSE', 'COSMOS', 'ASTEROID', 'JUPITER', 'GRAVITY', 'LAUNCH'] },
  { name: 'Sports', words: ['SOCCER', 'RUGBY', 'TENNIS', 'CRICKET', 'HOCKEY', 'BOXING', 'GOLF', 'ROWING', 'CYCLING', 'KARATE', 'NETBALL', 'SPRINT', 'RELAY', 'DIVING', 'SKIING', 'SURFING', 'ARCHERY', 'JUDO'] },
  { name: 'Weather', words: ['RAIN', 'STORM', 'THUNDER', 'CLOUD', 'SUNNY', 'WINDY', 'FOGGY', 'SNOW', 'HAIL', 'FROST', 'BREEZE', 'DRIZZLE', 'RAINBOW', 'MONSOON', 'HUMID', 'DROUGHT', 'CYCLONE', 'SLEET'] },
  { name: 'In the Kitchen', words: ['SPOON', 'FORK', 'KNIFE', 'PLATE', 'BOWL', 'KETTLE', 'OVEN', 'GRILL', 'WHISK', 'LADLE', 'GRATER', 'BLENDER', 'TOASTER', 'APRON', 'SIEVE', 'PAN', 'MUG', 'TEAPOT'] },
  { name: 'Music', words: ['GUITAR', 'PIANO', 'DRUMS', 'VIOLIN', 'FLUTE', 'TRUMPET', 'CHORUS', 'MELODY', 'RHYTHM', 'TEMPO', 'LYRICS', 'BASS', 'BANJO', 'HARP', 'CELLO', 'OPERA', 'CHORD', 'TUNE'] },
  { name: 'The Ocean', words: ['WHALE', 'SHARK', 'DOLPHIN', 'CORAL', 'OCTOPUS', 'SQUID', 'TURTLE', 'WAVE', 'TIDE', 'REEF', 'CRAB', 'LOBSTER', 'SEAWEED', 'OYSTER', 'JELLYFISH', 'SALMON', 'ANCHOR', 'SHELL'] },
  { name: 'School', words: ['PENCIL', 'ERASER', 'RULER', 'BOOK', 'LESSON', 'TEACHER', 'PUPIL', 'EXAM', 'HOMEWORK', 'LIBRARY', 'CHALK', 'DESK', 'SCIENCE', 'HISTORY', 'MATHS', 'ESSAY', 'GRADE', 'RECESS'] },
  { name: 'Jobs', words: ['DOCTOR', 'NURSE', 'FARMER', 'PILOT', 'CHEF', 'BAKER', 'TEACHER', 'LAWYER', 'DRIVER', 'ARTIST', 'DENTIST', 'PLUMBER', 'TAILOR', 'WRITER', 'BANKER', 'POLICE', 'SINGER', 'COACH'] },
]
