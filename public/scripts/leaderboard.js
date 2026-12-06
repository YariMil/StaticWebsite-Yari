import { firebaseConfig, leaderboardCollection, colorField } from './firebase-config.js';

const form = document.getElementById('leaderboardForm');
const usernameInput = document.getElementById('username');
const submitButton = document.getElementById('submitScore');
const submissionStatus = document.getElementById('submissionStatus');
const boardStatus = document.getElementById('boardStatus');
const rows = document.getElementById('leaderboardRows');
const retryButton = document.getElementById('retryLeaderboard');
let firestore;
let entries;
let unsubscribe;
let saving = false;
let lastSubmission = '';

function setSwatch(element, rgb) {
    element.style.backgroundColor = `rgb(${rgb.join(', ')})`;
    element.setAttribute('aria-label', `RGB ${rgb.join(', ')}`);
    element.title = `RGB ${rgb.join(', ')}`;
}

function updatePreview() {
    const score = ClickCounterState.readScore();
    document.getElementById('previewScore').textContent = score.toLocaleString();
    setSwatch(document.getElementById('previewColor'), ClickCounterState.colorForScore(score));
}

function validEntry(entry) {
    return typeof entry.username === 'string' && entry.username.trim().length > 0
        && entry.username.length <= 24 && Number.isSafeInteger(entry.score) && entry.score >= 0
        && Array.isArray(entry[colorField]) && entry[colorField].length === 3
        && entry[colorField].every(value => Number.isInteger(value) && value >= 0 && value <= 255);
}

function renderEntries(snapshot) {
    const fragment = document.createDocumentFragment();
    const leaders = snapshot.docs.map(document => document.data()).filter(validEntry);
    leaders.forEach((entry, index) => {
        const row = document.createElement('tr');
        const username = document.createElement('th');
        username.scope = 'row';
        const rank = document.createElement('span');
        rank.className = 'leaderboard-rank';
        rank.textContent = String(index + 1).padStart(2, '0');
        const name = document.createElement('span');
        // Treat names as text, so user input can never become HTML.
        name.textContent = entry.username;
        username.append(rank, name);
        const color = document.createElement('td');
        const swatch = document.createElement('span');
        swatch.className = 'color-swatch';
        swatch.setAttribute('role', 'img');
        setSwatch(swatch, entry[colorField]);
        color.appendChild(swatch);
        const score = document.createElement('td');
        score.textContent = entry.score.toLocaleString();
        row.append(username, color, score);
        fragment.appendChild(row);
    });
    rows.replaceChildren(fragment);
    boardStatus.textContent = leaders.length ? '' : 'No scores yet. Be the first to add your color.';
    retryButton.hidden = true;
}

function errorMessage(error) {
    if (error.code === 'permission-denied') {
        return 'Firestore did not allow this request. The project owner needs to check the leaderboard security rules.';
    }
    return 'Could not connect to the leaderboard. Check your connection and try again.';
}

function listenForScores() {
    unsubscribe?.();
    boardStatus.textContent = 'Loading the leaderboard…';
    retryButton.hidden = true;
    const topScores = firestore.query(entries, firestore.orderBy('score', 'desc'), firestore.limit(100));
    unsubscribe = firestore.onSnapshot(topScores, { includeMetadataChanges: true }, snapshot => {
        // Local pending writes should not appear as confirmed public scores.
        if (snapshot.metadata.hasPendingWrites) return;
        renderEntries(snapshot);
        if (snapshot.metadata.fromCache) {
            boardStatus.textContent = 'Connecting… These saved results may be out of date.';
        }
    }, error => {
        console.error('Leaderboard could not be loaded.', error);
        boardStatus.textContent = `${errorMessage(error)} Any scores shown may be out of date.`;
        retryButton.hidden = false;
    });
}

async function connect() {
    retryButton.hidden = true;
    try {
        const [app, database] = await Promise.all([
            import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
            import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')
        ]);
        firestore = database;
        entries = firestore.collection(firestore.getFirestore(app.initializeApp(firebaseConfig)), leaderboardCollection);
        submitButton.disabled = false;
        submitButton.textContent = 'Post my score ↗';
        listenForScores();
    } catch (error) {
        console.error('Firebase could not be initialized.', error);
        boardStatus.textContent = errorMessage(error);
        submissionStatus.textContent = 'Submissions are unavailable until the connection is restored.';
        retryButton.hidden = false;
    }
}

form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!entries || saving || !form.reportValidity()) return;
    const username = usernameInput.value.trim();
    if (!username) {
        submissionStatus.textContent = 'Enter a username with at least one visible character.';
        usernameInput.focus();
        return;
    }
    if (!navigator.onLine) {
        submissionStatus.textContent = 'You are offline. Reconnect before posting your score.';
        return;
    }
    const score = ClickCounterState.readScore();
    const signature = JSON.stringify([username, score]);
    if (signature === lastSubmission) {
        submissionStatus.textContent = 'You already posted this score. Keep clicking to earn a new entry.';
        return;
    }
    saving = true;
    submitButton.disabled = true;
    usernameInput.disabled = true;
    submitButton.textContent = 'Posting…';
    submissionStatus.textContent = 'Saving your entry. Waiting for Firestore to confirm…';
    try {
        await firestore.addDoc(entries, { username, score, [colorField]: ClickCounterState.colorForScore(score) });
        lastSubmission = signature;
        submissionStatus.textContent = `Posted! ${username}, your ${score.toLocaleString()} clicks are saved.`;
        try {
            localStorage.setItem('leaderboardUsername', username);
        } catch (error) {
            console.warn('Username could not be remembered.', error);
        }
    } catch (error) {
        console.error('Score could not be submitted.', error);
        submissionStatus.textContent = errorMessage(error);
    } finally {
        saving = false;
        submitButton.disabled = false;
        usernameInput.disabled = false;
        submitButton.textContent = 'Post my score ↗';
        updatePreview();
    }
});

retryButton.addEventListener('click', () => entries ? listenForScores() : connect());
window.addEventListener('storage', updatePreview);
window.addEventListener('focus', updatePreview);
try {
    usernameInput.value = localStorage.getItem('leaderboardUsername') || '';
} catch (error) {
    console.warn('Username could not be loaded.', error);
}
updatePreview();
connect();
