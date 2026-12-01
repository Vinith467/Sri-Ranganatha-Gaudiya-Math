export const DEFAULT_SITE_INFO = {
  name: 'Sri Ranganatha Gaudiya Math',
  sanskritInvocation: 'Sri Guru Gaurangau Jayatah',
  tagline: 'A Sanctuary of Gaudiya Vaishnava Devotion, Harinam Sankirtan & Vedic Wisdom',
  heroDescription:
    'Dedicated to the teachings of Sri Chaitanya Mahaprabhu and the sacred Rupanuga Guru-Parampara, Sri Ranganatha Gaudiya Math welcomes devotees and seekers for daily darshan, kirtan, Bhagavatam discourses, and selfless seva.',
  heroImagePublicId: '/images/hero%20banner%20image.png',
  heroImageAlt: 'Sri Gaura-Nitai Harinam Sankirtan at Sri Ranganatha Gaudiya Math',
  address: 'Sri Ranganatha Gaudiya Matha, Near Nrityagram, Hesaraghatta, Bengaluru',
  phone: '7353734666 / 9342992290',
  email: 'contact@sriranganathagaudiyamath.org',
  morningHours: '4:30 AM – 12:30 PM',
  eveningHours: '4:30 PM – 8:45 PM',
  dailyQuote: {
    verse: 'harer nāma harer nāma harer nāmaiva kevalam\nkalau nāsty eva nāsty eva nāsty eva gatir anyathā',
    meaning:
      'In this age of Kali, there is no other way, no other way, no other way for spiritual realization than chanting the holy names of the Lord.',
    source: 'Brihan-naradiya Purana • Taught by Sri Chaitanya Mahaprabhu',
  },
};

export const DEFAULT_LINEAGE_INTRO = {
  kicker: 'Guru-Parampara & Sacred History',
  title: 'Lineage of the Gaudiya Sampradaya',
  lead: 'Historically, the Gaudiya Sampradaya began in the early 16th century in the Gauda region (modern-day West Bengal and Bangladesh) with the teachings and devotional movement of Chaitanya Mahaprabhu (1486–1534). While its spiritual lineage traces back to Madhvacharya (13th century) and the 15th-century ascetic Madhavendra Puri—who introduced the mood of ecstatic devotion (prema-bhakti) to Bengal and Vrindavan—its distinct historical development unfolded across four major eras:',
  rootsChain: [
    'Madhvacharya (13th Century)',
    'Madhavendra Puri (15th Century)',
    'Chaitanya Mahaprabhu (1486–1534)',
    'Gaudiya Math & Global Lineage',
  ],
};

export const DEFAULT_LINEAGE_ERAS = [
  {
    id: 'era-1',
    eraNumber: '01',
    periodLabel: '1486–1534',
    title: 'The Catalyst: Chaitanya Mahaprabhu (1486–1534)',
    imagePublicId: '/images/1.png',
    imageAlt: 'Sri Chaitanya Mahaprabhu and the Sankirtana Movement',
    imageTitle: 'Sri Chaitanya Mahaprabhu (1486–1534)',
    imageSubtitle: 'Nabadwip, Sankirtana & Puri',
    points: [
      {
        heading: 'Origins in Nabadwip',
        text: 'Born Vishvambhara Mishra in 1486 in Nabadwip, West Bengal, he was initially a celebrated Sanskrit scholar. Following his initiation by Ishvara Puri in Gaya, he became the leader of a transformative devotional (bhakti) revival.',
      },
      {
        heading: 'The Sankirtana Movement',
        text: "He popularized public congregational chanting (sankirtana) of Krishna's names, breaking rigid caste and social barriers by opening spiritual practice to everyone.",
      },
      {
        heading: 'Final Years in Puri',
        text: 'After taking renunciation (sannyasa) in 1510, he traveled across India before settling in Puri, Odisha, for the last 24 years of his life.',
      },
    ],
  },
  {
    id: 'era-2',
    eraNumber: '02',
    periodLabel: '16th Century',
    title: 'Theological Systematization in Vrindavan (16th Century)',
    imagePublicId: '/images/2.png',
    imageAlt: 'The Six Goswamis of Vrindavan',
    imageTitle: 'The Six Goswamis of Vrindavan',
    imageSubtitle: 'Braj & Achintya Bheda Abheda',
    points: [
      {
        heading: 'The Six Goswamis',
        text: 'Chaitanya Mahaprabhu left only one short written work (Shikshashtakam), instead tasking six close scholarly disciples—Rupa, Sanatana, Jiva, Raghunatha Dasa, Raghunatha Bhatta, and Gopala Bhatta Goswami—with codifying his philosophy in Vrindavan.',
      },
      {
        heading: 'Foundational Literature',
        text: 'They excavated forgotten holy sites in Braj and authored major Sanskrit treatises establishing the philosophy of Achintya Bheda Abheda (inconceivable simultaneous oneness and difference).',
      },
      {
        heading: 'Unifying the Tradition',
        text: "Later in the 16th century, figures like Narottama Dasa, Srinivasa Acharya, and Shyamananda brought these texts back to Bengal and Odisha. Events like the historic Kheturi Festival (c. 1574) helped organize and unify the movement's regional branches (parivaras).",
      },
    ],
  },
  {
    id: 'era-3',
    eraNumber: '03',
    periodLabel: '17th–18th Centuries',
    title: 'Consolidation and Decline (17th–18th Centuries)',
    imagePublicId: '/images/3.png',
    imageAlt: 'Baladeva Vidyabhushana and Govinda Bhashya',
    imageTitle: 'Consolidation & Govinda Bhashya',
    imageSubtitle: 'Baladeva Vidyabhushana in Jaipur',
    points: [
      {
        heading: 'Scriptural Defense',
        text: "In the early 1700s, scholar Baladeva Vidyabhushana wrote the Govinda Bhashya (a commentary on the Brahma Sutras) in Jaipur to formally defend the Gaudiya tradition's connection to the Brahma-Madhva line.",
      },
      {
        heading: 'Fragmentation',
        text: 'Over the next century, the tradition lost centralized institutional cohesion and fragmented into smaller, sometimes unorthodox offshoots (apasampradayas).',
      },
    ],
  },
  {
    id: 'era-4',
    eraNumber: '04',
    periodLabel: '19th–20th Centuries',
    title: 'Modern Renaissance and Global Spread (19th–20th Centuries)',
    imagePublicId: '/images/4.png',
    imageAlt: 'Bhaktivinoda Thakura, Bhaktisiddhanta Sarasvati Thakura, and Gaudiya Math',
    imageTitle: 'Modern Renaissance & Gaudiya Math',
    imageSubtitle: 'Bhaktivinoda Thakura & Gaudiya Math',
    points: [
      {
        heading: 'Bhaktivinoda Thakura (1838–1914)',
        text: "A Bengali magistrate and prolific writer, he revitalized the tradition by recovering neglected texts, identifying Chaitanya's birthplace in Mayapur, and presenting Gaudiya philosophy to modern audiences.",
      },
      {
        heading: 'Gaudiya Math & ISKCON',
        text: 'His son, Bhaktisiddhanta Sarasvati Thakura, founded the Gaudiya Math in 1920 to establish modern temples and printing presses across India. Later, his disciple A. C. Bhaktivedanta Swami Prabhupada founded ISKCON in New York in 1966, spreading Gaudiya Vaishnavism globally.',
      },
    ],
  },
];

export const DEFAULT_DARSHAN_SCHEDULE = [
  {
    id: 'mangala',
    time: '04:30 AM',
    minutesFromMidnight: 270,
    ritual: 'Mangala Arati & Tulasi Puja',
    note: 'First auspicious morning darshan followed by Sri Guru Vandana & Harinam.',
    period: 'Morning',
  },
  {
    id: 'shringar',
    time: '07:15 AM',
    minutesFromMidnight: 435,
    ritual: 'Shringar Darshan & Guru Puja',
    note: 'Deities adorned in fresh garlands & silks, followed by Srimad Bhagavatam discourse.',
    period: 'Morning',
  },
  {
    id: 'rajbhoga',
    time: '12:00 PM',
    minutesFromMidnight: 720,
    ritual: 'Raj Bhoga Arati',
    note: 'Midday Maha-Naivedya offering; temple doors rest from 12:30 PM to 4:30 PM.',
    period: 'Morning',
  },
  {
    id: 'utthapan',
    time: '04:30 PM',
    minutesFromMidnight: 990,
    ritual: 'Utthapan Darshan',
    note: 'Evening awakening darshan and quiet meditative japa in the mandapam.',
    period: 'Evening',
  },
  {
    id: 'gaura',
    time: '06:30 PM',
    minutesFromMidnight: 1110,
    ritual: 'Sandhya & Sri Gaura Arati',
    note: 'Vibrant evening arati with mridanga, kartals, and Bhagavad-gita reading.',
    period: 'Evening',
  },
  {
    id: 'shayan',
    time: '08:30 PM',
    minutesFromMidnight: 1230,
    ritual: 'Shayan Arati & Darshan Closure',
    note: 'Final nocturnal offering before the Deities rest at 8:45 PM.',
    period: 'Evening',
  },
];

export const DEFAULT_MATH_EVENTS = [
  {
    id: 'dhanurmasa-padayatra',
    title: 'Annual Dhanurmasa Tirupati Tirumala Maha Padayatra',
    titleKn: 'ವಾರ್ಷಿಕ ಧನುರ್ಮಾಸ ತಿರುಪತಿ ತಿರುಮಲ ಮಹಾ ಪಾದಯಾತ್ರೆ',
    dateLabel: 'Registration: Oct 1 – Nov 1',
    dateLabelKn: 'ನೋಂದಣಿ: ಅಕ್ಟೋಬರ್ 1 – ನವೆಂಬರ್ 1',
    timeLabel: 'Deeksha: Nov 1 • Sriranga Pavana Padayatra Samiti',
    timeLabelKn: 'ದೀಕ್ಷೆ: ನವೆಂಬರ್ 1 • ಶ್ರೀರಂಗ ಪಾವನ ಪಾದಯಾತ್ರಾ ಸಮಿತಿ',
    location: 'Sri Ranganatha Gaudiya Matha, Hesaraghatta, Bengaluru',
    locationKn: 'ಶ್ರೀ ರಂಗನಾಥ ಗೌಡೀಯ ಮಠ, ಹೆಸರಘಟ್ಟ, ಬೆಂಗಳೂರು',
    description:
      'Walk of Devotion towards Liberation conducted by Sriranga Pavana Padayatra Seva Samiti. Click to review the Declaration Letter and submit your online Padayatra application.',
    descriptionKn:
      'ಶ್ರೀರಂಗ ಪಾವನ ಪಾದಯಾತ್ರಾ ಸೇವಾ ಸಮಿತಿಯ ವತಿಯಿಂದ ಆಯೋಜಿಸಲಾದ ಮುಕ್ತಿಯತ್ತ ಭಕ್ತಿಯ ನಡಿಗೆ. ಘೋಷಣಾ ಪತ್ರವನ್ನು ಓದಿ ಆನ್‌ಲೈನ್ ಪಾದಯಾತ್ರೆ ಅರ್ಜಿ ಸಲ್ಲಿಸಲು ಕ್ಲಿಕ್ ಮಾಡಿ.',
    imagePublicId: 'sri-ranganatha-gaudiya-math/event-padayatra',
    registrationOpen: true,
  },
];

export const DEFAULT_EVENTS = [
  {
    id: 'sunday-satsang',
    title: 'Weekly Sunday Bhagavatam Satsang & Maha-Prasadam',
    category: 'Satsang',
    dateLabel: 'Every Sunday',
    timeLabel: '5:30 PM – 8:30 PM',
    location: 'Main Kirtan Hall',
    description:
      'Evening Harinam Sankirtan, Sri Gaura Arati, illuminating discourse on Srimad Bhagavatam, and community Maha-Prasadam feast.',
    imagePublicId: 'sri-ranganatha-gaudiya-math/sunday-satsang',
  },
  {
    id: 'ekadashi',
    title: 'Shuddha Ekadashi Vrata & Akhanda Harinam',
    category: 'Ekadashi',
    dateLabel: 'Twice Monthly (11th Lunar Day)',
    timeLabel: 'Morning & Evening Sessions',
    location: 'Temple Sanctum',
    description:
      'Observance of Ekadashi with heightened Nama-japa, Ekadashi Mahatmya reading, and deep evening kirtan.',
    imagePublicId: 'sri-ranganatha-gaudiya-math/ekadashi-kirtan',
  },
  {
    id: 'mahotsav',
    title: 'Sri Gaura Purnima & Annual Math Mahotsav',
    category: 'Mahotsav',
    dateLabel: 'Upcoming Festival Calendar',
    timeLabel: 'Full Day Abhisheka & Feast',
    location: 'Sri Ranganatha Gaudiya Math',
    description:
      'Grand Maha-Abhisheka, pushpanjali, kirtan mela, and special discourses by senior Vaishnava sannyasis.',
    imagePublicId: 'sri-ranganatha-gaudiya-math/mahotsav',
  },
];

export const DEFAULT_SEVA_OPTIONS = [
  {
    id: 'annadan',
    title: 'Annadan & Prasadam Seva',
    subtitle: 'Nourish visiting devotees & guests',
    description:
      'Sponsor daily temple Raj-Bhoga or Sunday Maha-Prasadam distributions sanctified at the altar.',
    suggestedLabel: 'Daily / Festival Seva',
  },
  {
    id: 'pushpa-bhoga',
    title: 'Archana, Pushpa & Bhoga Seva',
    subtitle: 'Fresh garlands, lamps & offerings',
    description:
      'Offer tulasi, fragrant flower garlands, ghee lamps, and special bhoga in the name of your family.',
    suggestedLabel: 'Sankalpa Seva',
  },
  {
    id: 'grantha',
    title: 'Vedic Grantha & Ashram Seva',
    subtitle: 'Support temple upkeep & scriptures',
    description:
      'Contribute toward maintaining the Math, guest ashram facilities, and printing Gaudiya Vaishnava literature.',
    suggestedLabel: 'Math Maintenance',
  },
];

export const DEFAULT_GALLERY_ITEMS = [
  {
    id: 'gal-1',
    title: 'Sri Sri Radha-Krishna & Sri Ranganatha Altar',
    caption: 'Morning Shringar Darshan adorned with seasonal blossoms',
    publicId: 'sri-ranganatha-gaudiya-math/gallery-altar',
    aspect: 'tall',
  },
  {
    id: 'gal-2',
    title: 'Evening Gaura Arati Sankirtan',
    caption: 'Devotees gathered with mridanga and kartals',
    publicId: 'sri-ranganatha-gaudiya-math/gallery-kirtan',
    aspect: 'wide',
  },
  {
    id: 'gal-3',
    title: 'Tulasi Maharani Courtyard',
    caption: 'Daily parikrama and deepam offering at dawn',
    publicId: 'sri-ranganatha-gaudiya-math/gallery-tulasi',
    aspect: 'square',
  },
  {
    id: 'gal-4',
    title: 'Festival Maha-Prasadam Seva',
    caption: 'Sanctified feast lovingly served to pilgrims',
    publicId: 'sri-ranganatha-gaudiya-math/gallery-prasadam',
    aspect: 'square',
  },
];
