# BigQuery Release Radar 📡

A modern, fast, and responsive dashboard to track, search, filter, and share the latest Google BigQuery updates.

## 🌟 Features

*   **Real-time Atom Feed Ingestion**: Connects directly to the official Google Cloud BigQuery release notes feed without CORS issues using a backend proxy.
*   **Granular Update Splitting**: Automatically parses daily release log entries into individual, category-specific micro-cards (Features, Announcements, Issues, Deprecations).
*   **Dynamic Client-side Search**: Full-text searching against update text, categories, or dates in real-time.
*   **Categorized Filtering**: Select individual category pills to filter out specific announcement/update classes.
*   **Live Analytics**: Dynamic statistics counters reflecting the distribution of features, announcements, and issues in the current feed state.
*   **X (Twitter) Draft Composer**: Compose updates with an interactive drawer that tracks character limits under X's link policy (which counts any link as exactly 23 characters) and truncates text cleanly.
*   **Copy to Clipboard**: Quick-copy formatted updates (complete with source links) directly from each individual update card for sharing on Slack, Teams, or email.
*   **CSV Exporter**: Instantly export the current viewed/filtered release notes to an Excel-friendly CSV spreadsheet.
*   **Back to Top Navigation**: A smooth-scroll floating arrow button that fades in once you scroll past one full viewport height, adapting dynamically to slide above active drawers on mobile interfaces.

---

## 🛠️ Technology Stack

*   **Backend**: Python, [Flask](https://flask.palletsprojects.com/)
*   **XML Parsing**: Python standard `xml.etree.ElementTree`
*   **Frontend**: HTML5 (Semantic), Vanilla CSS3 (Custom design system + background glow effects), Vanilla ES6 JavaScript

---

## 📂 Project Structure

```text
├── app.py                # Flask application, backend feed scraper, XML parser
├── templates/
│   └── index.html        # App layout shell, controls, and Twitter drawer panel
└── static/
    ├── css/
    │   └── style.css     # CSS custom properties, grid layouts, glassmorphism, animations
    └── js/
        └── app.js        # Client state management, DOM parsing, searches, Twitter intent
```

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.7 or higher
*   pip (Python package installer)

### Setup & Installation

1.  **Navigate to the project directory**:
    ```bash
    cd "my-project"
    ```

2.  **Install Flask**:
    ```bash
    pip install Flask
    ```

3.  **Run the application**:
    ```bash
    python app.py
    ```

4.  **Open in your web browser**:
    Access the app at [http://127.0.0.1:5000](http://127.0.0.1:5000)

---

## 💻 Usage

1.  **Scan and Search**: Type key phrases (like `Gemini`, `partition`, `JSON`, `export`) into the search bar to locate specific topics instantly.
2.  **Filter**: Tap category badges (e.g. `Features`, `Issues`) to focus on specific update kinds.
3.  **Refresh**: Click the **Refresh Feed** button at the top-right to pull fresh notes from Google's servers.
4.  **Tweet an Update**:
    *   Click on any update card to expand the **X Composer Drawer** at the bottom of the viewport.
    *   Review/edit the pre-formatted tweet text.
    *   Click **Post on X** to open a new tab containing the official Twitter web composer, pre-populated with your draft.
