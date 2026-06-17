import os
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    try:
        # Use urllib to fetch the feed
        req = urllib.request.Request(
            FEED_URL,
            headers={
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        )
        with urllib.request.urlopen(req, timeout=15) as response:
            xml_data = response.read()
        
        # Parse XML
        # Atom feed uses namespace 'http://www.w3.org/2005/Atom'
        root = ET.fromstring(xml_data)
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = []
        for entry in root.findall('atom:entry', ns):
            title_el = entry.find('atom:title', ns)
            title = title_el.text if title_el is not None else "Unknown Date"
            
            id_el = entry.find('atom:id', ns)
            entry_id = id_el.text if id_el is not None else ""
            
            updated_el = entry.find('atom:updated', ns)
            updated = updated_el.text if updated_el is not None else ""
            
            # Find the alternate link (permalink)
            link_href = ""
            for link in entry.findall('atom:link', ns):
                rel = link.attrib.get('rel')
                if rel == 'alternate' or not rel:
                    link_href = link.attrib.get('href', '')
                    if link_href:
                        break
            
            content_el = entry.find('atom:content', ns)
            content = content_el.text if content_el is not None else ""
            
            entries.append({
                'title': title,
                'id': entry_id,
                'updated': updated,
                'link': link_href,
                'content': content
            })
            
        return {'status': 'success', 'data': entries}
    except Exception as e:
        return {'status': 'error', 'message': str(e)}

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/feed')
def get_feed():
    feed_data = fetch_and_parse_feed()
    return jsonify(feed_data)

if __name__ == '__main__':
    # Default to port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
