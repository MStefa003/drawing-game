// Word bank for the drawing game - English and Greek
const words = {
    english: {
        easy: [
            "cat", "dog", "sun", "moon", "star", "tree", "house", "car", "fish", "bird",
            "book", "ball", "hat", "cup", "door", "bed", "cake", "apple", "banana", "pizza",
            "chair", "table", "phone", "clock", "lamp", "shoe", "sock", "shirt", "pants", "dress",
            "rain", "snow", "cloud", "fire", "water", "grass", "flower", "leaf", "rock", "sand",
            "baby", "smile", "heart", "egg", "bread", "milk", "cheese", "ice cream", "cookie", "candy",
            "bus", "train", "ship", "plane", "bike", "key", "pen", "pencil", "bag", "box",
            "king", "queen", "lion", "bear", "duck", "frog", "cow", "pig", "sheep", "goat",
            "nose", "eye", "ear", "mouth", "hand", "foot", "leg", "arm", "head", "hair"
        ],
        medium: [
            "airplane", "helicopter", "bicycle", "motorcycle", "submarine", "rocket", "parachute",
            "rainbow", "lightning", "tornado", "volcano", "waterfall", "mountain", "island", "desert",
            "butterfly", "elephant", "giraffe", "penguin", "dolphin", "octopus", "dinosaur", "dragon",
            "castle", "bridge", "lighthouse", "windmill", "fountain", "statue", "pyramid",
            "guitar", "piano", "trumpet", "violin", "drums", "microphone", "headphones",
            "camera", "telescope", "microscope", "compass", "scissors", "hammer", "wrench",
            "birthday", "wedding", "fireworks", "carnival", "parade", "concert", "camping",
            "skiing", "surfing", "skateboard", "bowling", "tennis", "basketball", "football",
            "avocado", "coconut", "pineapple", "watermelon", "strawberry", "blueberry", "raspberry",
            "kangaroo", "koala", "panda", "tiger", "zebra", "monkey", "gorilla", "camel",
            "doctor", "nurse", "teacher", "police", "firefighter", "artist", "chef", "pilot"
        ],
        hard: [
            "constellation", "architecture", "hieroglyphics", "silhouette", "kaleidoscope",
            "metamorphosis", "photosynthesis", "bioluminescence", "archaeology", "renaissance",
            "quarterback", "cheerleader", "gymnastics", "trampoline", "scoreboard",
            "grandfather", "nightmare", "imagination", "reflection", "invisible",
            "electricity", "magnetism", "gravity", "dimension", "parallel",
            "democracy", "revolution", "civilization", "mythology", "philosophy",
            "saxophone", "xylophone", "accordion", "harmonica", "orchestra",
            "chameleon", "jellyfish", "porcupine", "armadillo", "flamingo",
            "skyscraper", "chandelier", "escalator", "trampoline", "helicopter",
            "cappuccino", "marshmallow", "spaghetti", "croissant", "mayonnaise",
            "quarantine", "vaccination", "laboratory", "university", "library",
            "astronaut", "seismologist", "paleontologist", "astronomer", "magician"
        ]
    },
    greek: {
        easy: [
            "γάτα", "σκύλος", "ήλιος", "φεγγάρι", "αστέρι", "δέντρο", "σπίτι", "αυτοκίνητο", "ψάρι", "πουλί",
            "βιβλίο", "μπάλα", "καπέλο", "φλιτζάνι", "πόρτα", "κρεβάτι", "τούρτα", "μήλο", "μπανάνα", "πίτσα",
            "καρέκλα", "τραπέζι", "τηλέφωνο", "ρολόι", "λάμπα", "παπούτσι", "κάλτσα", "πουκάμισο", "παντελόνι", "φόρεμα",
            "βροχή", "χιόνι", "σύννεφο", "φωτιά", "νερό", "γρασίδι", "λουλούδι", "φύλλο", "πέτρα", "άμμος",
            "μωρό", "χαμόγελο", "καρδιά", "αυγό", "ψωμί", "γάλα", "τυρί", "παγωτό", "μπισκότο", "καραμέλα",
            "λεωφορείο", "τρένο", "πλοίο", "αεροπλάνο", "ποδήλατο", "κλειδί", "στυλό", "μολύβι", "τσάντα", "κουτί",
            "βασιλιάς", "βασίλισσα", "λιοντάρι", "αρκούδα", "πάπια", "βάτραχος", "αγελάδα", "γουρούνι", "πρόβατο", "κατσίκα",
            "μύτη", "μάτι", "αυτί", "στόμα", "χέρι", "πόδι", "κεφάλι", "μαλλιά"
        ],
        medium: [
            "αεροπλάνο", "ελικόπτερο", "ποδήλατο", "μοτοσικλέτα", "υποβρύχιο", "πύραυλος", "αλεξίπτωτο",
            "ουράνιο τόξο", "κεραυνός", "ανεμοστρόβιλος", "ηφαίστειο", "καταρράκτης", "βουνό", "νησί", "έρημος",
            "πεταλούδα", "ελέφαντας", "καμηλοπάρδαλη", "πιγκουίνος", "δελφίνι", "χταπόδι", "δεινόσαυρος", "δράκος",
            "κάστρο", "γέφυρα", "φάρος", "ανεμόμυλος", "σιντριβάνι", "άγαλμα", "πυραμίδα",
            "κιθάρα", "πιάνο", "τρομπέτα", "βιολί", "τύμπανα", "μικρόφωνο", "ακουστικά",
            "κάμερα", "τηλεσκόπιο", "μικροσκόπιο", "πυξίδα", "ψαλίδι", "σφυρί", "κατσαβίδι",
            "γενέθλια", "γάμος", "πυροτεχνήματα", "καρναβάλι", "παρέλαση", "συναυλία", "κατασκήνωση",
            "σκι", "σερφ", "πατίνι", "μπόουλινγκ", "τένις", "μπάσκετ", "ποδόσφαιρο",
            "αβοκάντο", "καρύδα", "ανανάς", "καρπούζι", "φράουλα", "βατόμουρο",
            "καγκουρό", "κοάλα", "πάντα", "τίγρης", "ζέβρα", "μαϊμού", "γορίλας", "καμήλα",
            "γιατρός", "νοσοκόμα", "δάσκαλος", "αστυνομικός", "πυροσβέστης", "μάγειρας"
        ],
        hard: [
            "αστερισμός", "αρχιτεκτονική", "ιερογλυφικά", "σιλουέτα", "καλειδοσκόπιο",
            "μεταμόρφωση", "φωτοσύνθεση", "βιοφωταύγεια", "αρχαιολογία", "αναγέννηση",
            "γυμναστική", "τραμπολίνο", "πίνακας σκορ",
            "παππούς", "εφιάλτης", "φαντασία", "αντανάκλαση", "αόρατος",
            "ηλεκτρισμός", "μαγνητισμός", "βαρύτητα", "διάσταση", "παράλληλος",
            "δημοκρατία", "επανάσταση", "πολιτισμός", "μυθολογία", "φιλοσοφία",
            "σαξόφωνο", "ξυλόφωνο", "ακορντεόν", "φυσαρμόνικα", "ορχήστρα",
            "χαμαιλέοντας", "μέδουσα", "σκαντζόχοιρος", "φλαμίνγκο",
            "ουρανοξύστης", "πολυέλαιος", "κυλιόμενη σκάλα",
            "καπουτσίνο", "ζαχαρωτό", "μακαρονάδα", "κρουασάν", "μαγιονέζα",
            "καραντίνα", "εμβολιασμός", "εργαστήριο", "πανεπιστήμιο", "βιβλιοθήκη",
            "αστροναύτης", "σεισμολόγος", "παλαιοντολόγος", "αστρονόμος", "μάγος"
        ]
    }
};

// Get words based on language and difficulty settings
function getFilteredWords(language = 'english', difficulty = 'all') {
    let wordPool = [];

    const languages = language === 'both' ? ['english', 'greek'] : [language];
    const difficulties = difficulty === 'all' ? ['easy', 'medium', 'hard'] : [difficulty];

    languages.forEach(lang => {
        if (words[lang]) {
            difficulties.forEach(diff => {
                if (words[lang][diff]) {
                    wordPool = wordPool.concat(words[lang][diff]);
                }
            });
        }
    });

    return wordPool;
}

// Get random words for the drawer to choose from
function getRandomWords(count = 3, language = 'english', difficulty = 'all') {
    const wordPool = getFilteredWords(language, difficulty);
    const selected = [];
    const usedIndices = new Set();

    if (wordPool.length === 0) {
        // Fallback to all English words if no words found
        return getRandomWords(count, 'english', 'all');
    }

    while (selected.length < count && selected.length < wordPool.length) {
        const index = Math.floor(Math.random() * wordPool.length);
        if (!usedIndices.has(index)) {
            usedIndices.add(index);
            selected.push(wordPool[index]);
        }
    }

    return selected;
}

// Get word difficulty
function getWordDifficulty(word) {
    // Check English words
    if (words.english.easy.includes(word)) return 'easy';
    if (words.english.medium.includes(word)) return 'medium';
    if (words.english.hard.includes(word)) return 'hard';

    // Check Greek words
    if (words.greek.easy.includes(word)) return 'easy';
    if (words.greek.medium.includes(word)) return 'medium';
    if (words.greek.hard.includes(word)) return 'hard';

    return 'medium';
}

// Generate hint string (underscores with some letters revealed)
function generateHint(word, revealCount = 0) {
    const chars = word.split('');
    const hint = chars.map(char => char === ' ' ? ' ' : '_');

    if (revealCount > 0) {
        const letterIndices = [];
        chars.forEach((char, index) => {
            if (char !== ' ') letterIndices.push(index);
        });

        // Shuffle and pick indices to reveal
        const shuffled = letterIndices.sort(() => Math.random() - 0.5);
        const toReveal = shuffled.slice(0, Math.min(revealCount, letterIndices.length));

        toReveal.forEach(index => {
            hint[index] = chars[index];
        });
    }

    return hint.join('');
}

module.exports = {
    words,
    getRandomWords,
    getFilteredWords,
    getWordDifficulty,
    generateHint
};
