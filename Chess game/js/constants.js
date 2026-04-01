var PIECE_URLS = {
    'wP': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wP.svg',
    'wN': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wN.svg',
    'wB': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wB.svg',
    'wR': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wR.svg',
    'wQ': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wQ.svg',
    'wK': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/wK.svg',
    'bP': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bP.svg',
    'bN': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bN.svg',
    'bB': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bB.svg',
    'bR': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bR.svg',
    'bQ': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bQ.svg',
    'bK': 'https://raw.githubusercontent.com/lichess-org/lila/master/public/piece/cburnett/bK.svg',
};

var CATEGORIES = {
    BRILLIANT: { label: 'Brilliant', color: '#1baca6', bg: '#1baca6', icon: '!!' },
    GREAT: { label: 'Great', color: '#5c8bb0', bg: '#5c8bb0', icon: '!' },
    BOOK: { label: 'Book', color: '#a88865', bg: '#a88865', icon: '📖' },
    BEST: { label: 'Best', color: '#96bc4b', bg: '#96bc4b', icon: '★' },
    EXCELLENT: { label: 'Excellent', color: '#96bc4b', bg: '#96bc4b', icon: '👍' },
    GOOD: { label: 'Good', color: '#96ab8c', bg: '#96ab8c', icon: '✓' },
    INACCURACY: { label: 'Inaccuracy', color: '#f6c044', bg: '#f6c044', icon: '?!' },
    MISTAKE: { label: 'Mistake', color: '#e58f2a', bg: '#e58f2a', icon: '?' },
    MISS: { label: 'Miss', color: '#ff7769', bg: '#ff7769', icon: '✖' },
    BLUNDER: { label: 'Blunder', color: '#ca3431', bg: '#ca3431', icon: '??' },
};

var SAMPLE_PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[Date "2026.03.10"]
[Round "-"]
[White "its_me_ashu_m"]
[Black "DrZugzwangMrZwischenzug"]
[Result "1-0"]
[WhiteElo "1212"]
[BlackElo "1210"]

1. d4 f5 2. c4 d5 3. cxd5 Qxd5 4. Nc3 Qd8 5. Qc2 e6 6. Qa4+ Bd7 7. Qb3 Nf6
8. Qxb7 Nc6 9. Qb3 Nxd4 10. Qd1 Nc6 11. e3 Bd6 12. Nf3 O-O 13. Bc4 Bc8 14.
Ng5 Re8 15. Qf3 h6 16. Nxe6 Bxe6 17. Bxe6+ Rxe6 18. Qxc6 Kh8 19. Qf3 g6 20.
Nd5 Nxd5 21. Qxd5 Qe7 22. Qxa8+ Qe8 23. Qxe8+ Rxe8 24. O-O h5 25. Rd1 Kh7
26. b3 a6 27. Bb2 Rb8 28. Rd5 Kh6 29. Be5 Bxe5 30. Rxe5 Rd8 31. Re7 Rd2 32. Rxc7
Rb2 33. Ra7 Kg5 34. Rxa6 Kh6 35. f4 Re2 36. Re6 Kg7 37. Kf1 Rb2 38. Rd1 Rxa2 39.
Rd7+ Kh6 40. Rdd6 h4 41. Rxg6+ Kh5 42. Rg5# 1-0`;
