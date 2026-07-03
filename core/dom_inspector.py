import json
from typing import Dict, Any, List

class DOMInspector:
    """
    Deep Data Analysis module for the custom agent.
    Extracts the DOM tree, identifies interactive elements, and calculates bounding boxes.
    Provides a compressed representation for the LLM.
    """
    def __init__(self, page):
        self.page = page

    async def get_interactive_elements(self) -> (str, Dict[int, Any]):
        """
        Injects JS into the page to extract all interactive elements, their bounding boxes,
        and generates a token-efficient map for the LLM.
        Returns:
            - string representation for the prompt.
            - dict mapping node_id to playwright selector/coordinates.
        """
        js_script = """
        () => {
            function getCssSelector(el) {
                if (el.id) return '#' + el.id;
                let path = [];
                while (el.nodeType === Node.ELEMENT_NODE) {
                    let selector = el.nodeName.toLowerCase();
                    if (el.id) { selector += '#' + el.id; path.unshift(selector); break; }
                    let sibling = el, nth = 1;
                    while (sibling = sibling.previousElementSibling) {
                        if (sibling.nodeName.toLowerCase() == selector) nth++;
                    }
                    if (nth != 1) selector += ":nth-of-type("+nth+")";
                    path.unshift(selector);
                    el = el.parentNode;
                }
                return path.join(" > ");
            }
            
            function getXPath(el) {
                if (el.id) return `//*[@id="${el.id}"]`;
                let parts = [];
                while (el && el.nodeType === Node.ELEMENT_NODE) {
                    let sibling = el.previousSibling;
                    let count = 1;
                    while (sibling) {
                        if (sibling.nodeType === Node.ELEMENT_NODE && sibling.nodeName === el.nodeName) count++;
                        sibling = sibling.previousSibling;
                    }
                    let part = el.nodeName.toLowerCase() + (count > 1 ? `[${count}]` : '[1]');
                    parts.unshift(part);
                    el = el.parentNode;
                }
                return parts.length ? '/' + parts.join('/') : null;
            }

            function getTestId(el) {
                return el.getAttribute('data-testid') || el.getAttribute('data-test-id') || el.getAttribute('data-test') || null;
            }
            
            function getAriaName(el) {
                let name = el.getAttribute('aria-label') || el.getAttribute('name') || el.title || el.innerText || '';
                return name.trim().substring(0, 50);
            }
            
            function getAnchorText(el) {
                let sibling = el.previousElementSibling;
                while (sibling) {
                    if (sibling.innerText && sibling.innerText.trim() !== '') return sibling.innerText.trim().substring(0, 50);
                    sibling = sibling.previousElementSibling;
                }
                return null;
            }

            const interactiveSelectors = 'a, button, input, select, textarea, [role="button"], [role="link"], [tabindex]:not([tabindex="-1"])';
            const elements = document.querySelectorAll(interactiveSelectors);
            let nodes = [];
            let idCounter = 1;
            
            elements.forEach(el => {
                const rect = el.getBoundingClientRect();
                
                // Only include visible elements
                if (rect.width > 0 && rect.height > 0 && rect.top >= 0 && rect.left >= 0) {
                    let text = getAriaName(el);
                    
                    if (text !== '' || el.tagName.toLowerCase() === 'input') {
                        if (text === '') text = 'empty input';
                        nodes.push({
                            node_id: idCounter++,
                            tag: el.tagName.toLowerCase(),
                            text: text,
                            inner_text: el.innerText ? el.innerText.trim() : '',
                            selector: getCssSelector(el),
                            xpath: getXPath(el),
                            test_id: getTestId(el),
                            aria_name: text,
                            role: el.getAttribute('role') || el.tagName.toLowerCase(),
                            anchor_text: getAnchorText(el),
                            x: Math.round(rect.x + rect.width / 2),
                            y: Math.round(rect.y + rect.height / 2),
                            width: Math.round(rect.width),
                            height: Math.round(rect.height)
                        });
                        el.setAttribute('data-ag-node-id', idCounter - 1);
                    }
                }
            });
            return nodes;
        }
        """
        
        nodes_data = await self.page.evaluate(js_script)
        
        node_map = {}
        dom_string_lines = ["Interactive Elements Map:"]
        
        for node in nodes_data:
            nid = node['node_id']
            node_map[str(nid)] = node  # E-04: Always string keys for consistent lookup
            dom_string_lines.append(f"[{nid}] <{node['tag']}> \"{node['text']}\"")
            
        dom_string = "\\n".join(dom_string_lines)
        return dom_string, node_map

    async def get_page_text(self) -> str:
        """Gets a clean text representation of the page content."""
        js_script = "() => document.body.innerText;"
        text = await self.page.evaluate(js_script)
        # basic cleanup
        lines = [line.strip() for line in text.split('\\n') if line.strip()]
        return "\\n".join(lines)
