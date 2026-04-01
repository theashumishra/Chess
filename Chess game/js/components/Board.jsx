function ChessBoard({ fen, lastMove, category, currentPly }) {
    const board = React.useMemo(() => {
        const c = new Chess(fen);
        return c.board();
    }, [fen]);

    const squares = [];
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const isDark = (r + c) % 2 !== 0;
            const piece = board[r][c];

            const file = String.fromCharCode(97 + c);
            const rank = 8 - r;
            const squareName = `${file}${rank}`;

            const isHighlighted = lastMove && (lastMove.from === squareName || lastMove.to === squareName);
            const isDestination = lastMove && lastMove.to === squareName;

            let dx = 0, dy = 0;
            if (isDestination && lastMove) {
                const fromCol = lastMove.from.charCodeAt(0) - 97;
                const fromRow = 8 - parseInt(lastMove.from[1]);
                dx = (fromCol - c) * 100;
                dy = (fromRow - r) * 100;
            }

            squares.push(
                <div key={`${r}-${c}`} className={`square ${isDark ? 'square-dark' : 'square-light'}`}>
                    {isHighlighted && <div className="highlight"></div>}

                    {piece && (
                        <div
                            key={`${currentPly}-${squareName}-${piece.type}`}
                            className={`piece ${isDestination ? 'sliding' : ''}`}
                            style={{
                                backgroundImage: `url(${PIECE_URLS[piece.color + piece.type.toUpperCase()]})`,
                                '--dx': `${dx}%`,
                                '--dy': `${dy}%`
                            }}
                        />
                    )}

                    {isDestination && category && category.label !== 'Good' && category.label !== 'Book' && (
                        <div
                            className="absolute -top-3 -right-3 w-8 h-8 rounded-full flex items-center justify-center font-extrabold text-white z-40 shadow-[0_2px_4px_rgba(0,0,0,0.6)] border-2 border-[#312e2b] animate-bounce"
                            style={{ backgroundColor: category.bg }}
                            title={category.label}
                        >
                            {category.icon}
                        </div>
                    )}

                    {c === 0 && <span className="absolute top-1 left-1 text-xs font-bold opacity-50 z-20" style={{color: isDark ? '#ebecd0' : '#779556'}}>{rank}</span>}
                    {r === 7 && <span className="absolute bottom-1 right-1 text-xs font-bold opacity-50 z-20" style={{color: isDark ? '#ebecd0' : '#779556'}}>{file}</span>}
                </div>
            );
        }
    }

    return <div className="chess-board shadow-2xl">{squares}</div>;
}
