const touchMedia = window.matchMedia("(pointer: coarse), (max-width: 900px)");
const textSources = new WeakMap();
const attributeSources = new WeakMap();
const translatedAttributeNames = ["aria-label", "title", "placeholder"];

function touchCopy(value) {
    return value.replace(/클릭/g, "터치").replace(/Click/g, "Touch").replace(/click/g, "touch");
}

function updateText(node) {
    const current = node.nodeValue;
    let entry = textSources.get(node);
    if (!entry || current !== entry.rendered) {
        entry = { source: current, rendered: current };
        textSources.set(node, entry);
    }
    const next = touchMedia.matches ? touchCopy(entry.source) : entry.source;
    if (current !== next) node.nodeValue = next;
    entry.rendered = next;
}

function updateAttribute(element, name) {
    const current = element.getAttribute(name);
    if (current === null) return;
    let sources = attributeSources.get(element);
    if (!sources) {
        sources = new Map();
        attributeSources.set(element, sources);
    }
    let entry = sources.get(name);
    if (!entry || current !== entry.rendered) {
        entry = { source: current, rendered: current };
        sources.set(name, entry);
    }
    const next = touchMedia.matches ? touchCopy(entry.source) : entry.source;
    if (current !== next) element.setAttribute(name, next);
    entry.rendered = next;
}

function updateNode(node) {
    if (node.nodeType === Node.TEXT_NODE) {
        updateText(node);
        return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE && node.nodeType !== Node.DOCUMENT_NODE) return;
    if (node.nodeType === Node.ELEMENT_NODE) {
        for (const name of translatedAttributeNames) updateAttribute(node, name);
    }
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) updateText(walker.currentNode);
    if (node.nodeType === Node.ELEMENT_NODE) {
        for (const element of node.querySelectorAll("[aria-label], [title], [placeholder]")) {
            for (const name of translatedAttributeNames) updateAttribute(element, name);
        }
    }
}

function refreshCopy() {
    updateNode(document.body);
}

const observer = new MutationObserver(records => {
    for (const record of records) {
        if (record.type === "characterData") updateText(record.target);
        else if (record.type === "attributes") updateAttribute(record.target, record.attributeName);
        else record.addedNodes.forEach(updateNode);
    }
});

refreshCopy();
observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: translatedAttributeNames,
});
touchMedia.addEventListener("change", refreshCopy);
