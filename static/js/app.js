// Application State
let allUpdates = [];
let filteredUpdates = [];
let selectedUpdateId = null;
let currentFilter = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const filterPills = document.getElementById('filter-pills');
const cardsGrid = document.getElementById('cards-grid');
const loadingSkeleton = document.getElementById('loading-skeleton');
const errorState = document.getElementById('error-state');
const errorMessage = document.getElementById('error-message');
const retryBtn = document.getElementById('retry-btn');
const emptyState = document.getElementById('empty-state');

// Stats Elements
const statsBanner = document.getElementById('stats-banner');
const totalCountEl = document.getElementById('total-count');
const featureCountEl = document.getElementById('feature-count');
const announcementCountEl = document.getElementById('announcement-count');
const issueCountEl = document.getElementById('issue-count');

// Drawer Elements
const tweetDrawer = document.getElementById('tweet-drawer');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountEl = document.getElementById('char-count');
const closeDrawerBtn = document.getElementById('close-drawer-btn');
const deselectBtn = document.getElementById('deselect-btn');
const sendTweetBtn = document.getElementById('send-tweet-btn');
const toastContainer = document.getElementById('toast-container');

// Initial Setup
document.addEventListener('DOMContentLoaded', () => {
    fetchReleaseNotes();
    setupEventListeners();
});

// Event Listeners
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchReleaseNotes);
    retryBtn.addEventListener('click', fetchReleaseNotes);
    
    // Search input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        clearSearchBtn.style.display = searchQuery ? 'block' : 'none';
        filterAndRender();
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        filterAndRender();
    });

    // Category pills
    filterPills.addEventListener('click', (e) => {
        const pill = e.target.closest('.pill');
        if (!pill) return;
        
        // Remove active class from all pills
        filterPills.querySelectorAll('.pill').forEach(p => p.classList.remove('active'));
        // Add active to current
        pill.classList.add('active');
        
        currentFilter = pill.getAttribute('data-category');
        filterAndRender();
    });

    // Tweet Drawer Textarea Character Counter
    tweetTextarea.addEventListener('input', () => {
        const text = tweetTextarea.value;
        const length = calculateXLength(text);
        charCountEl.textContent = length;
        
        if (length > 280) {
            charCountEl.classList.add('warning');
            sendTweetBtn.disabled = true;
        } else {
            charCountEl.classList.remove('warning');
            sendTweetBtn.disabled = false;
        }
    });

    // Close drawer buttons
    closeDrawerBtn.addEventListener('click', deselectUpdate);
    deselectBtn.addEventListener('click', deselectUpdate);

    // Send tweet (Web Intent)
    sendTweetBtn.addEventListener('click', publishTweet);

    // Export CSV
    const exportCsvBtn = document.getElementById('export-csv-btn');
    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', exportToCSV);
    }

    // Back to Top functionality
    const backToTopBtn = document.getElementById('back-to-top-btn');
    if (backToTopBtn) {
        window.addEventListener('scroll', () => {
            // Fade in button after scrolling past one full viewport height
            if (window.scrollY > window.innerHeight) {
                backToTopBtn.classList.add('show');
            } else {
                backToTopBtn.classList.remove('show');
            }
        });

        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }
}

// Fetch release notes from backend API
async function fetchReleaseNotes() {
    // Show loading state
    loadingSkeleton.style.display = 'grid';
    cardsGrid.style.display = 'none';
    errorState.style.display = 'none';
    emptyState.style.display = 'none';
    refreshBtn.classList.add('loading');
    refreshBtn.disabled = true;
    
    showToast('info', 'Fetching BigQuery release notes...');
    deselectUpdate();

    try {
        const response = await fetch('/api/feed');
        const result = await response.json();
        
        if (result.status === 'success') {
            processFeedData(result.data);
            showToast('success', 'Release notes updated!');
        } else {
            throw new Error(result.message || 'Failed to parse the XML feed.');
        }
    } catch (error) {
        console.error('Error fetching feed:', error);
        errorMessage.textContent = error.message;
        errorState.style.display = 'flex';
        loadingSkeleton.style.display = 'none';
        showToast('error', 'Error loading release notes.');
    } finally {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
    }
}

// Process the raw entries and split them by <h3> headings
function processFeedData(entries) {
    allUpdates = [];
    
    entries.forEach(entry => {
        const parsedSubUpdates = parseEntryContent(entry);
        allUpdates.push(...parsedSubUpdates);
    });
    
    // Sort updates chronologically (newest first, based on date/id structure)
    // Actually, the feed returns entries newest first, so we keep that order.
    
    // Calculate and display statistics
    updateStatistics();
    
    // Render
    filterAndRender();
}

// Parse HTML contents of an entry and divide into individual update nodes
function parseEntryContent(entry) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(entry.content, 'text/html');
    const children = Array.from(doc.body.children);
    
    const updates = [];
    let currentCategory = 'Update';
    let currentHtml = '';
    let currentText = '';
    let hasContent = false;
    let subIndex = 0;
    
    children.forEach((child) => {
        if (child.tagName === 'H3') {
            // Save the previous section
            if (hasContent) {
                updates.push(createUpdateObject(entry, subIndex++, currentCategory, currentHtml, currentText));
            }
            currentCategory = child.textContent.trim();
            currentHtml = '';
            currentText = '';
            hasContent = false;
        } else {
            currentHtml += child.outerHTML;
            currentText += child.textContent + ' ';
            hasContent = true;
        }
    });
    
    // Add the final section
    if (hasContent) {
        updates.push(createUpdateObject(entry, subIndex, currentCategory, currentHtml, currentText));
    }
    
    // Fallback if the entry has no valid children but has text
    if (updates.length === 0 && entry.content.trim()) {
        updates.push({
            id: `${entry.id}#sub-0`,
            date: entry.title,
            category: 'Update',
            contentHtml: entry.content,
            link: entry.link,
            rawText: doc.body.textContent.trim()
        });
    }
    
    return updates;
}

// Helper to construct a clean update object
function createUpdateObject(entry, index, category, html, text) {
    // Standardize category name
    let cleanCategory = category.toLowerCase().trim();
    if (cleanCategory.includes('feature')) cleanCategory = 'Feature';
    else if (cleanCategory.includes('announcement')) cleanCategory = 'Announcement';
    else if (cleanCategory.includes('issue')) cleanCategory = 'Issue';
    else if (cleanCategory.includes('deprecation')) cleanCategory = 'Deprecation';
    else cleanCategory = category; // fallback (e.g. Changed, Changed behavior)
    
    return {
        id: `${entry.id}#sub-${index}`,
        date: entry.title,
        category: cleanCategory,
        contentHtml: html,
        link: entry.link,
        rawText: text.replace(/\s+/g, ' ').trim()
    };
}

// Compute counts for the header stats banner
function updateStatistics() {
    const total = allUpdates.length;
    const features = allUpdates.filter(u => u.category === 'Feature').length;
    const announcements = allUpdates.filter(u => u.category === 'Announcement').length;
    const issues = allUpdates.filter(u => u.category === 'Issue').length;
    
    totalCountEl.textContent = total;
    featureCountEl.textContent = features;
    announcementCountEl.textContent = announcements;
    issueCountEl.textContent = issues;
    
    statsBanner.style.display = total > 0 ? 'flex' : 'none';
}

// Filter all updates by category chip and search keywords, then render cards
function filterAndRender() {
    filteredUpdates = allUpdates.filter(update => {
        // 1. Category Filter
        if (currentFilter !== 'all') {
            if (update.category.toLowerCase() !== currentFilter) {
                return false;
            }
        }
        
        // 2. Search query filter
        if (searchQuery) {
            const matchesText = update.rawText.toLowerCase().includes(searchQuery);
            const matchesCategory = update.category.toLowerCase().includes(searchQuery);
            const matchesDate = update.date.toLowerCase().includes(searchQuery);
            return matchesText || matchesCategory || matchesDate;
        }
        
        return true;
    });

    renderCards();
}

// Render filtered updates list
function renderCards() {
    loadingSkeleton.style.display = 'none';
    
    if (filteredUpdates.length === 0) {
        cardsGrid.style.display = 'none';
        emptyState.style.display = 'flex';
        return;
    }
    
    emptyState.style.display = 'none';
    cardsGrid.style.display = 'grid';
    cardsGrid.innerHTML = '';
    
    filteredUpdates.forEach(update => {
        const card = document.createElement('div');
        card.className = `update-card ${selectedUpdateId === update.id ? 'selected' : ''}`;
        card.setAttribute('data-id', update.id);
        
        // Define theme colors dynamically based on category
        let colorVar = '--color-update';
        let badgeClass = 'badge-update';
        if (update.category === 'Feature') {
            colorVar = '--color-feature';
            badgeClass = 'badge-feature';
        } else if (update.category === 'Announcement') {
            colorVar = '--color-announcement';
            badgeClass = 'badge-announcement';
        } else if (update.category === 'Issue') {
            colorVar = '--color-issue';
            badgeClass = 'badge-issue';
        } else if (update.category === 'Deprecation') {
            colorVar = '--color-deprecation';
            badgeClass = 'badge-deprecation';
        }
        
        card.style.setProperty('--category-color', `var(${colorVar})`);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="badge ${badgeClass}">${update.category}</span>
                <span class="card-date">${update.date}</span>
            </div>
            <div class="card-content">
                ${update.contentHtml}
            </div>
            <div class="card-footer">
                <div class="selection-indicator">
                    <div class="checkbox-custom">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </div>
                    <span>Select to Tweet</span>
                </div>
                <div class="card-actions">
                    <button class="btn-card-copy" title="Copy text to clipboard">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="copy-icon">
                            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                        </svg>
                        <span>Copy</span>
                    </button>
                    <button class="btn-card-tweet" title="Tweet about this directly">
                        <svg viewBox="0 0 24 24" class="x-logo">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </div>
            </div>
        `;
        
        // Card clicking toggles selection
        card.addEventListener('click', (e) => {
            // If the user clicked a link in the card, don't trigger selection toggle
            if (e.target.tagName === 'A' || e.target.closest('a')) {
                return;
            }
            
            // If they clicked the copy button
            if (e.target.closest('.btn-card-copy')) {
                e.stopPropagation();
                copyUpdateToClipboard(update);
                return;
            }
            
            // If they clicked the direct tweet button
            if (e.target.closest('.btn-card-tweet')) {
                e.stopPropagation();
                selectUpdate(update.id);
                publishTweet();
                return;
            }
            
            toggleSelectUpdate(update.id);
        });
        
        cardsGrid.appendChild(card);
    });
}

// Select an update card and show bottom drawer
function selectUpdate(id) {
    selectedUpdateId = id;
    const update = allUpdates.find(u => u.id === id);
    if (!update) return;
    
    // Highlight active card
    document.querySelectorAll('.update-card').forEach(card => {
        if (card.getAttribute('data-id') === id) {
            card.classList.add('selected');
        } else {
            card.classList.remove('selected');
        }
    });
    
    // Generate pre-populated Tweet text
    const tweetText = generateTweetText(update);
    tweetTextarea.value = tweetText;
    
    // Update character counter
    const xLength = calculateXLength(tweetText);
    charCountEl.textContent = xLength;
    
    if (xLength > 280) {
        charCountEl.classList.add('warning');
        sendTweetBtn.disabled = true;
    } else {
        charCountEl.classList.remove('warning');
        sendTweetBtn.disabled = false;
    }
    
    // Slide up drawer
    tweetDrawer.classList.add('active');
}

// Toggle card selection
function toggleSelectUpdate(id) {
    if (selectedUpdateId === id) {
        deselectUpdate();
    } else {
        selectUpdate(id);
    }
}

// Deselect active card and close drawer
function deselectUpdate() {
    selectedUpdateId = null;
    document.querySelectorAll('.update-card').forEach(card => {
        card.classList.remove('selected');
    });
    tweetDrawer.classList.remove('active');
}

// Generate pre-populated Tweet text with smart truncation for X character limits
function generateTweetText(update) {
    const prefix = `📢 BigQuery ${update.category} (${update.date}):\n\n`;
    
    // X counts any URL as exactly 23 characters
    const xUrlLength = 23;
    const suffix = `\n\nRead more: ${update.link}`;
    
    // Total text length limit is 280
    // Remaining length for raw text = 280 - prefix - suffix - margin
    const allowedTextLength = 280 - prefix.length - suffix.length + (update.link.length - xUrlLength) - 10;
    
    let text = update.rawText;
    
    // Strip HTML links format if any remains, and trim
    if (text.length > allowedTextLength) {
        text = text.substring(0, allowedTextLength - 3).trim() + '...';
    }
    
    return `${prefix}${text}${suffix}`;
}

// Calculate the character length that X will see (counting links as 23 characters)
function calculateXLength(text) {
    // Simple regex to find URL links
    const urlPattern = /https?:\/\/[^\s]+/g;
    const urls = text.match(urlPattern) || [];
    
    let length = text.length;
    urls.forEach(url => {
        // Subtract actual length, add 23
        length = length - url.length + 23;
    });
    
    return length;
}

// Open X Post Intent window
function publishTweet() {
    const tweetText = tweetTextarea.value.trim();
    if (!tweetText) return;
    
    const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    window.open(xUrl, '_blank');
    
    showToast('success', 'Opening X composer...');
    
    // Auto deselect after a short delay
    setTimeout(() => {
        deselectUpdate();
    }, 1000);
}

// Toast notification helper
function showToast(type, message) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconSvg = '';
    if (type === 'success') {
        iconSvg = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'error') {
        iconSvg = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else {
        // info
        iconSvg = `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }
    
    toast.innerHTML = `
        ${iconSvg}
        <span>${message}</span>
    `;
    
    toastContainer.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        toast.classList.add('removing');
        toast.addEventListener('transitionend', () => {
            toast.remove();
        });
    }, 4000);
}

// Copy single update raw content to clipboard
function copyUpdateToClipboard(update) {
    const formattedText = `📢 BigQuery ${update.category} (${update.date}):\n\n${update.rawText}\n\nRead more: ${update.link}`;
    
    // Fallback if clipboard API is blocked in some browsers
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(formattedText).then(() => {
            showToast('success', 'Copied formatted update to clipboard!');
        }).catch(err => {
            console.error('Failed to copy text: ', err);
            showToast('error', 'Failed to copy to clipboard.');
        });
    } else {
        // Fallback method
        const textarea = document.createElement('textarea');
        textarea.value = formattedText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast('success', 'Copied formatted update to clipboard!');
        } catch (err) {
            console.error('Fallback copy failed: ', err);
            showToast('error', 'Failed to copy to clipboard.');
        }
        document.body.removeChild(textarea);
    }
}

// Export the currently filtered set of updates to a CSV file
function exportToCSV() {
    if (filteredUpdates.length === 0) {
        showToast('error', 'No updates available to export.');
        return;
    }
    
    // CSV headers
    const headers = ['Date', 'Category', 'Update Content', 'Link'];
    
    // Mapping entries
    const rows = filteredUpdates.map(update => [
        update.date,
        update.category,
        update.rawText,
        update.link
    ]);
    
    // Generate CSV content with double quote escaping
    const csvContent = [headers, ...rows].map(row => 
        row.map(value => {
            const escapedValue = (value || '').toString().replace(/"/g, '""');
            return `"${escapedValue}"`;
        }).join(',')
    ).join('\n');
    
    try {
        // Force UTF-8 BOM so Excel opens it correctly with special characters
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        
        // Dynamic name reflecting filter type & current date
        const filterName = currentFilter === 'all' ? 'all' : currentFilter.toLowerCase();
        const dateStr = new Date().toISOString().split('T')[0];
        link.setAttribute('download', `bigquery_updates_${filterName}_${dateStr}.csv`);
        
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        showToast('success', `Exported ${filteredUpdates.length} updates to CSV!`);
    } catch (error) {
        console.error('Error exporting CSV:', error);
        showToast('error', 'Failed to generate CSV export.');
    }
}
