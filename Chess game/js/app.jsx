const { useState, useEffect, useRef, useMemo } = React;

function App() {
    const [pgnInput, setPgnInput] = useState(SAMPLE_PGN);
    const [status, setStatus] = useState('IDLE');
    const [progress, setProgress] = useState(0);
    const [activeTab, setActiveTab] = useState('GAME');

    const [fens, setFens] = useState(['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1']);
    const [movesData, setMovesData] = useState([]);
    const [currentPly, setCurrentPly] = useState(0);
    const [summaryData, setSummaryData] = useState(null);
    const [evalHistory, setEvalHistory] = useState([]);

    const workerRef = useRef(null);

    const sounds = useMemo(() => ({
        move: new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/move-self.mp3'),
        capture: new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/capture.mp3'),
        check: new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/check.mp3'),
        castle: new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/castle.mp3'),
        start: new Audio('https://images.chesscomfiles.com/chess-themes/sounds/_MP3_/default/game-start.mp3')
    }), []);

    useEffect(() => {
        if (status !== 'DONE') return;

        if (currentPly === 0) {
            sounds.start.currentTime = 0;
            sounds.start.play().catch(e => console.warn('Autoplay blocked:', e));
        } else {
            const move = movesData[currentPly - 1];
            if (!move) return;

            let soundToPlay = sounds.move;
            if (move.san.includes('+') || move.san.includes('#')) {
                soundToPlay = sounds.check;
            } else if (move.san.includes('x')) {
                soundToPlay = sounds.capture;
            } else if (move.san.includes('O-O')) {
                soundToPlay = sounds.castle;
            }

            soundToPlay.currentTime = 0;
            soundToPlay.play().catch(e => console.warn('Autoplay blocked:', e));
        }
    }, [currentPly, status, movesData, sounds]);

    useEffect(() => {
        const initWorker = async () => {
            try {
                const response = await fetch('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.0/stockfish.js');
                const code = await response.text();
                const blob = new Blob([code], { type: 'application/javascript' });
                workerRef.current = new Worker(URL.createObjectURL(blob));
                workerRef.current.postMessage('uci');
            } catch (e) {
                console.error("Failed to load Stockfish", e);
                alert("Could not load chess engine. Make sure you have internet access.");
            }
        };
        initWorker();
        return () => { if (workerRef.current) workerRef.current.terminate(); };
    }, []);

    const handleAnalyze = async () => {
        if (!workerRef.current) return;

        const game = new Chess();
        if (!game.load_pgn(pgnInput)) {
            alert('Invalid PGN format!');
            return;
        }

        const headers = game.header();
        const baseWhiteElo = parseInt(headers.WhiteElo) || 1200;
        const baseBlackElo = parseInt(headers.BlackElo) || 1200;

        setStatus('ANALYZING');
        setActiveTab('GAME');
        setProgress(0);

        const history = game.history({ verbose: true });
        const fenList = ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'];

        const tempGame = new Chess();
        for (let move of history) {
            tempGame.move(move);
            fenList.push(tempGame.fen());
        }
        setFens(fenList);

        const evaluationsRaw = [];
        const depth = 12;

        workerRef.current.postMessage('ucinewgame');

        for (let i = 0; i < fenList.length; i++) {
            setProgress(Math.round(((i) / fenList.length) * 100));

            const c = new Chess(fenList[i]);
            if (c.in_checkmate()) {
                const isWhite = fenList[i].includes(' w ');
                evaluationsRaw.push({ score: isWhite ? -10000 : 10000, bestMoveUci: null });
                continue;
            }
            if (c.in_draw() || c.in_stalemate() || c.in_threefold_repetition()) {
                evaluationsRaw.push({ score: 0, bestMoveUci: null });
                continue;
            }

            const result = await new Promise(resolve => {
                let currentScore = 0;
                let bestMoveUci = null;

                const listener = (e) => {
                    const line = typeof e.data === 'string' ? e.data : '';

                    if (line.includes('score cp')) {
                        const match = line.match(/score cp (-?\d+)/);
                        if (match) currentScore = parseInt(match[1]);
                    } else if (line.includes('score mate')) {
                        const match = line.match(/score mate (-?\d+)/);
                        if (match) {
                            const mateIn = parseInt(match[1]);
                            currentScore = mateIn > 0 ? 10000 - mateIn * 10 : -10000 - mateIn * 10;
                        }
                    }

                    if (line.startsWith('bestmove')) {
                        workerRef.current.removeEventListener('message', listener);
                        const match = line.match(/bestmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/);
                        if (match) bestMoveUci = match[1];

                        const isWhiteToMove = fenList[i].includes(' w ');
                        resolve({
                            score: isWhiteToMove ? currentScore : -currentScore,
                            bestMoveUci: bestMoveUci
                        });
                    }
                };
                workerRef.current.addEventListener('message', listener);
                workerRef.current.postMessage(`position fen ${fenList[i]}`);
                workerRef.current.postMessage(`go depth ${depth}`);
            });
            evaluationsRaw.push(result);
        }

        const processedMoves = [];
        let whiteAccSum = 0, blackAccSum = 0;
        let wMoves = 0, bMoves = 0;
        const counts = { w: {}, b: {} };
        Object.keys(CATEGORIES).forEach(k => { counts.w[k] = 0; counts.b[k] = 0; });

        const phaseStats = {
            w: { opening: { sum: 0, count: 0 }, middlegame: { sum: 0, count: 0 }, endgame: { sum: 0, count: 0 } },
            b: { opening: { sum: 0, count: 0 }, middlegame: { sum: 0, count: 0 }, endgame: { sum: 0, count: 0 } }
        };

        for (let i = 0; i < history.length; i++) {
            const move = history[i];
            const isWhite = i % 2 === 0;
            const side = isWhite ? 'w' : 'b';

            const evalObjBefore = evaluationsRaw[i] || {score: 0};
            const evalObjAfter = evaluationsRaw[i+1] || {score: 0};

            const evalBefore = evalObjBefore.score;
            const evalAfter = evalObjAfter.score;

            let bestMoveSan = null;
            if (evalObjBefore.bestMoveUci) {
                try {
                    const temp = new Chess(fenList[i]);
                    const m = temp.move({
                        from: evalObjBefore.bestMoveUci.substring(0, 2),
                        to: evalObjBefore.bestMoveUci.substring(2, 4),
                        promotion: evalObjBefore.bestMoveUci.length > 4 ? evalObjBefore.bestMoveUci[4] : undefined
                    });
                    if (m) bestMoveSan = m.san;
                } catch(e) {}
            }

            let wpBefore = isWhite ? calcWinPct(evalBefore) : calcWinPct(-evalBefore);
            let wpAfter = isWhite ? calcWinPct(evalAfter) : calcWinPct(-evalAfter);

            let wpl = wpBefore - wpAfter;
            wpl = Math.max(0, wpl);

            let categoryKey = 'GOOD';
            const moveStrUci = move.from + move.to + (move.promotion ? move.promotion : '');
            const isTopEngineMove = evalObjBefore.bestMoveUci === moveStrUci;

            const lostWinningAdvantage = wpBefore > 70 && wpAfter < 50;
            const missedForcedMate = Math.abs(evalBefore) > 9000 && Math.abs(evalAfter) < 9000;

            if (i < 4 && wpl <= 1.5 && move.san !== bestMoveSan) {
                categoryKey = 'BOOK';
            } else if (isTopEngineMove || wpl <= 1.5) {
                categoryKey = 'BEST';
                if (move.captured && wpBefore < 50 && wpAfter > 50) categoryKey = 'BRILLIANT';
                else if (move.san.includes('+') && wpl === 0 && wpBefore < 70) categoryKey = 'GREAT';
            } else if (wpl <= 4.0) {
                categoryKey = 'EXCELLENT';
            } else if (wpl <= 9.0) {
                categoryKey = 'GOOD';
            } else if (wpl <= 15.0) {
                categoryKey = 'INACCURACY';
            } else if (wpl <= 25.0) {
                if (lostWinningAdvantage || missedForcedMate) categoryKey = 'MISS';
                else categoryKey = 'MISTAKE';
            } else {
                if (lostWinningAdvantage || missedForcedMate) categoryKey = 'MISS';
                else categoryKey = 'BLUNDER';
            }

            // Tighter penalty multiplier (-0.07) for browser depth 12 WPL to match server depth 20 evaluations
            // REMOVED: Automatic 100% assignment to 'BEST' moves. A WPL of 1.0 will now properly yield ~93% accuracy instead of artificial 100%.
            let accuracy = 103.1668 * Math.exp(-0.07 * wpl) - 3.1669;
            accuracy = Math.max(0, Math.min(100, accuracy));

            counts[side][categoryKey]++;

            let phase = 'opening';
            const mat = countMaterial(fenList[i]);
            if (i > 16) {
                phase = 'middlegame';
                if (mat.wQ + mat.bQ === 0 || (mat.w < 15 && mat.b < 15)) {
                    phase = 'endgame';
                }
            }

            if (isWhite) { whiteAccSum += accuracy; wMoves++; }
            else { blackAccSum += accuracy; bMoves++; }

            phaseStats[side][phase].sum += accuracy;
            phaseStats[side][phase].count++;

            processedMoves.push({
                ...move,
                ply: i + 1,
                category: CATEGORIES[categoryKey],
                cpl: wpl,
                bestMoveSan
            });
        }

        setMovesData(processedMoves);
        setCurrentPly(0);
        setEvalHistory(evaluationsRaw.map(e => e.score));

        const finalWhiteAcc = wMoves ? (whiteAccSum / wMoves) : 100;
        const finalBlackAcc = bMoves ? (blackAccSum / bMoves) : 100;

        setSummaryData({
            headers,
            whiteAcc: finalWhiteAcc.toFixed(1),
            blackAcc: finalBlackAcc.toFixed(1),
            whiteRating: getEstRating(finalWhiteAcc.toFixed(1)),
            blackRating: getEstRating(finalBlackAcc.toFixed(1)),
            counts,
            phaseStats
        });

        setStatus('DONE');
        setActiveTab('SUMMARY');
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (status !== 'DONE') return;
            if (e.key === 'ArrowRight') setCurrentPly(p => Math.min(p + 1, fens.length - 1));
            if (e.key === 'ArrowLeft') setCurrentPly(p => Math.max(p - 1, 0));
            if (e.key === 'ArrowUp') setCurrentPly(0);
            if (e.key === 'ArrowDown') setCurrentPly(fens.length - 1);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [fens, status]);

    const renderMoveList = () => {
        const pairs = [];
        for (let i = 0; i < movesData.length; i += 2) {
            pairs.push({ w: movesData[i], b: movesData[i + 1], num: (i / 2) + 1 });
        }

        return (
            <div className="flex-1 overflow-y-auto mt-4 pr-2 text-sm bg-[#262421] rounded p-2 border border-[#3c3937] custom-scrollbar">
                {pairs.map((pair, idx) => (
                    <div key={idx} className="flex hover:bg-[#3c3937] py-1 border-b border-[#3c3937]">
                        <div className="w-8 text-gray-500 font-bold px-1">{pair.num}.</div>

                        <div
                            className={`flex-1 px-2 py-1 cursor-pointer rounded flex items-center justify-between ${currentPly === pair.w.ply ? 'bg-[#4b4847]' : 'hover:bg-[#4b4847]'}`}
                            onClick={() => setCurrentPly(pair.w.ply)}
                        >
                            <span className="font-semibold">{pair.w.san}</span>
                            {pair.w.category && pair.w.category.label !== 'Good' && (
                                <span className="font-bold ml-1" style={{color: pair.w.category.color}} title={pair.w.category.label}>
                                    {pair.w.category.icon}
                                </span>
                            )}
                        </div>

                        {pair.b ? (
                            <div
                                className={`flex-1 px-2 py-1 cursor-pointer rounded flex items-center justify-between ${currentPly === pair.b.ply ? 'bg-[#4b4847]' : 'hover:bg-[#4b4847]'}`}
                                onClick={() => setCurrentPly(pair.b.ply)}
                            >
                                <span className="font-semibold">{pair.b.san}</span>
                                {pair.b.category && pair.b.category.label !== 'Good' && (
                                    <span className="font-bold ml-1" style={{color: pair.b.category.color}} title={pair.b.category.label}>
                                        {pair.b.category.icon}
                                    </span>
                                )}
                            </div>
                        ) : <div className="flex-1 px-2 py-1"></div>}
                    </div>
                ))}
            </div>
        );
    };

    const renderSummary = () => {
        if (!summaryData) return null;
        const { headers, whiteAcc, blackAcc, whiteRating, blackRating, counts, phaseStats } = summaryData;

        const getPhaseBadge = (stats) => {
            if (stats.count === 0) return <span className="text-gray-500">-</span>;
            const avg = stats.sum / stats.count;
            let cat = CATEGORIES.BLUNDER;
            if (avg >= 90) cat = CATEGORIES.BEST;
            else if (avg >= 80) cat = CATEGORIES.EXCELLENT;
            else if (avg >= 70) cat = CATEGORIES.GOOD;
            else if (avg >= 55) cat = CATEGORIES.INACCURACY;
            else if (avg >= 40) cat = CATEGORIES.MISTAKE;

            return (
                <span className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow" style={{backgroundColor: cat.bg, fontSize: '11px'}} title={cat.label}>
                    {cat.icon}
                </span>
            );
        };

        return (
            <div className="flex flex-col h-full bg-[#262421] rounded overflow-hidden shadow-2xl">

                <div className="w-full">
                    <EvalGraph evals={evalHistory} currentPly={currentPly} onSelectPly={(p) => { setCurrentPly(p); setActiveTab('GAME'); }} />
                </div>

                <div className="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">

                    <div className="grid grid-cols-[80px_1fr_1fr] items-center gap-y-3 gap-x-2 w-full mt-2 mb-4">
                        <div></div>
                        <div className="text-center font-bold text-sm text-gray-200 truncate">{headers.White || 'Player1'}</div>
                        <div className="text-center font-bold text-sm text-gray-200 truncate">{headers.Black || 'Player2'}</div>

                        <div className="text-sm font-bold text-gray-200 text-left">Players</div>
                        <div className="flex justify-center">
                            <div className="w-14 h-14 bg-[#4b4847] rounded flex items-center justify-center border-2 border-[#81b64c] overflow-hidden">
                                <div className="w-full h-full bg-[#779556] flex items-center justify-center text-white text-xl font-bold">W</div>
                            </div>
                        </div>
                        <div className="flex justify-center">
                            <div className="w-14 h-14 bg-[#4b4847] rounded flex items-center justify-center border-2 border-[#3c3937] overflow-hidden">
                                <div className="w-full h-full bg-[#262421] flex items-center justify-center text-gray-400 text-xl font-bold">B</div>
                            </div>
                        </div>

                        <div className="text-sm font-bold text-gray-200 text-left mt-2">Accuracy</div>
                        <div className="flex justify-center mt-2">
                            <div className="bg-white text-black font-black text-xl py-1 px-4 rounded">{whiteAcc}</div>
                        </div>
                        <div className="flex justify-center mt-2">
                            <div className="bg-[#312e2b] text-white font-black text-xl py-1 px-4 rounded border border-[#4b4847]">{blackAcc}</div>
                        </div>
                    </div>

                    <div className="w-full border-t border-[#3c3937] my-4"></div>

                    <div className="flex flex-col gap-[8px] w-full px-2">
                        {Object.keys(CATEGORIES).map(k => {
                            if (k === 'BOOK' && counts.w[k] === 0 && counts.b[k] === 0) return null;

                            const cat = CATEGORIES[k];
                            return (
                                <div className="flex items-center text-sm font-bold w-full" key={k}>
                                    <div className="w-24 text-gray-100">{cat.label}</div>
                                    <div className="flex-1 text-right text-base" style={{color: cat.color}}>{counts.w[k] || 0}</div>
                                    <div className="w-12 flex justify-center">
                                        <span className="w-6 h-6 rounded-full flex items-center justify-center text-white shadow" style={{backgroundColor: cat.bg, fontSize: '11px'}}>
                                            {cat.icon}
                                        </span>
                                    </div>
                                    <div className="flex-1 text-left text-base" style={{color: cat.color}}>{counts.b[k] || 0}</div>
                                </div>
                            )
                        })}
                    </div>

                    <div className="w-full border-t border-[#3c3937] my-4 mt-8"></div>

                    <div className="flex items-center w-full font-bold mb-4">
                        <div className="w-24 text-gray-200 text-sm leading-tight">Game<br/>Rating</div>
                        <div className="flex-1 text-center bg-white text-black py-1.5 rounded mx-2 text-lg">{whiteRating}</div>
                        <div className="flex-1 text-center bg-[#312e2b] text-white py-1.5 rounded mx-2 text-lg border border-[#4b4847]">{blackRating}</div>
                    </div>

                    <div className="flex items-center w-full font-bold mb-4 mt-6">
                        <div className="w-24 text-gray-200 text-sm">Opening</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.w.opening)}</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.b.opening)}</div>
                    </div>
                    <div className="flex items-center w-full font-bold mb-4">
                        <div className="w-24 text-gray-200 text-sm">Middlegame</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.w.middlegame)}</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.b.middlegame)}</div>
                    </div>
                    <div className="flex items-center w-full font-bold mb-4">
                        <div className="w-24 text-gray-200 text-sm">Endgame</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.w.endgame)}</div>
                        <div className="flex-1 flex justify-center">{getPhaseBadge(phaseStats.b.endgame)}</div>
                    </div>

                </div>

                <div className="p-4 bg-[#262421] border-t border-[#3c3937]">
                    <button
                        className="w-full bg-[#81b64c] hover:bg-[#a3d160] text-white font-extrabold py-3.5 rounded-lg text-xl transition-colors shadow-lg"
                        onClick={() => setActiveTab('GAME')}
                    >
                        Start Review
                    </button>
                </div>
            </div>
        );
    };

    const currentLastMove = currentPly > 0 ? movesData[currentPly - 1] : null;

    return (
        <div className="min-h-screen p-4 flex flex-col items-center">
            <h1 className="text-3xl font-extrabold mb-4 flex items-center text-white tracking-wider">
                <span className="text-[#81b64c] mr-2">♞</span> Chess Analyzer Pro
            </h1>

            <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-3 gap-6">

                <div className="lg:col-span-2 flex flex-col items-center w-full">

                    <div className="flex w-full justify-center items-stretch max-w-[600px]">
                        {evalHistory.length > 0 && (
                            <EvalBar evaluation={evalHistory[currentPly]} />
                        )}

                        <div className="flex-1 w-full relative">
                            <ChessBoard
                                fen={fens[currentPly]}
                                lastMove={currentLastMove}
                                category={currentLastMove?.category}
                                currentPly={currentPly}
                            />
                        </div>
                    </div>

                    {status === 'DONE' && currentPly > 0 && currentLastMove &&
                     ['INACCURACY', 'MISTAKE', 'MISS', 'BLUNDER'].includes(
                         Object.keys(CATEGORIES).find(k => CATEGORIES[k].label === currentLastMove.category.label)
                     ) && currentLastMove.bestMoveSan && (
                        <div className="mt-4 w-full max-w-[600px] animate-fade-in">
                            <div className="bg-[#262421] px-4 py-3 rounded-xl border border-[#4b4847] shadow-xl flex items-center justify-center gap-3">
                                <span className="font-bold text-gray-300">💡 Engine suggests:</span>
                                <span className="font-extrabold text-[#96bc4b] text-xl bg-[#3c3937] px-4 py-1 rounded shadow-inner">
                                    {currentLastMove.bestMoveSan}
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2 mt-4 bg-[#262421] p-2 rounded-xl w-full max-w-[600px] justify-between shadow-lg border border-[#3c3937]">
                        <button onClick={() => setCurrentPly(0)} className="p-3 hover:bg-[#3c3937] rounded text-gray-400 hover:text-white transition">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>
                        </button>
                        <button onClick={() => setCurrentPly(p => Math.max(p - 1, 0))} className="p-3 hover:bg-[#3c3937] rounded text-gray-400 hover:text-white transition">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="15 18 9 12 15 6 15 18"></polygon></svg>
                        </button>

                        <div className="flex-1 flex items-center justify-center font-bold text-lg text-gray-400">
                           Move {Math.floor((currentPly + 1) / 2)} {currentPly % 2 === 1 ? 'White' : currentPly > 0 ? 'Black' : ''}
                        </div>

                        <button onClick={() => setCurrentPly(p => Math.min(p + 1, fens.length - 1))} className="p-3 hover:bg-[#3c3937] rounded text-gray-400 hover:text-white transition">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="9 18 15 12 9 6 9 18"></polygon></svg>
                        </button>
                        <button onClick={() => setCurrentPly(fens.length - 1)} className="p-3 hover:bg-[#3c3937] rounded text-gray-400 hover:text-white transition">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>
                        </button>
                    </div>
                </div>

                <div className="bg-[#312e2b] border border-[#4b4847] rounded-xl p-3 flex flex-col h-[650px] shadow-2xl">

                    <div className="flex border-b border-[#4b4847] mb-3">
                        <button
                            className={`flex-1 py-2 font-bold transition-colors ${activeTab === 'GAME' ? 'text-white border-b-2 border-[#81b64c]' : 'text-gray-400 hover:text-white'}`}
                            onClick={() => setActiveTab('GAME')}
                        >
                            Game
                        </button>
                        <button
                            className={`flex-1 py-2 font-bold transition-colors ${activeTab === 'SUMMARY' ? 'text-white border-b-2 border-[#81b64c]' : 'text-gray-400 hover:text-white'}`}
                            onClick={() => status === 'DONE' && setActiveTab('SUMMARY')}
                            disabled={status !== 'DONE'}
                        >
                            Review
                        </button>
                    </div>

                    <div className="flex-1 flex flex-col overflow-hidden">
                        {activeTab === 'GAME' && (
                            <>
                                {status === 'IDLE' && (
                                    <div className="flex-1 flex flex-col">
                                        <label className="text-sm text-gray-300 font-bold mb-2">Paste PGN here:</label>
                                        <textarea
                                            className="w-full flex-1 bg-[#262421] border border-[#4b4847] rounded p-3 text-sm text-gray-300 focus:outline-none focus:border-[#81b64c] resize-none custom-scrollbar"
                                            value={pgnInput}
                                            onChange={e => setPgnInput(e.target.value)}
                                            placeholder="[Event &quot;Live Chess&quot;]..."
                                        ></textarea>
                                        <button
                                            className="mt-4 w-full bg-[#81b64c] hover:bg-[#a3d160] text-white font-bold py-3 rounded text-lg transition-colors shadow-lg"
                                            onClick={handleAnalyze}
                                        >
                                            Analyze Game
                                        </button>
                                    </div>
                                )}

                                {status === 'ANALYZING' && (
                                    <div className="flex-1 flex flex-col items-center justify-center space-y-6">
                                        <div className="w-16 h-16 border-4 border-[#4b4847] border-t-[#81b64c] rounded-full animate-spin"></div>
                                        <div className="text-center">
                                            <h3 className="text-xl font-bold text-white mb-2">Engine is Reviewing...</h3>
                                            <p className="text-gray-400 mb-4">Analyzing with Stockfish</p>
                                            <div className="w-64 bg-[#262421] rounded-full h-4 overflow-hidden border border-[#4b4847]">
                                                <div className="bg-[#81b64c] h-full transition-all duration-300" style={{ width: `${progress}%` }}></div>
                                            </div>
                                            <p className="text-sm mt-2 font-bold text-[#81b64c]">{progress}% Complete</p>
                                        </div>
                                    </div>
                                )}

                                {status === 'DONE' && renderMoveList()}
                            </>
                        )}

                        {activeTab === 'SUMMARY' && renderSummary()}
                    </div>
                </div>

            </div>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
