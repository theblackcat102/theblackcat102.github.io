(() => {
  const content = document.querySelector(".longform .page__content");
  const toc = document.querySelector(".longform__toc");
  const margin = document.querySelector(".longform__notes");

  function addContents() {
    const headings = Array.from(content.querySelectorAll("h2[id], h3[id]"))
      .filter(heading => !heading.closest(".footnotes"));
    if (!headings.length) return;

    const list = toc.querySelector("ul");
    const details = toc.querySelector("details");
    const sidebar = window.matchMedia("screen and (min-width: 60em)");
    let parentItem;
    let sublist;

    const links = headings.map(heading => {
      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = `#${encodeURIComponent(heading.id)}`;
      const label = heading.cloneNode(true);
      label.querySelectorAll("sup").forEach(sup => sup.remove());
      link.textContent = label.textContent.trim();
      item.append(link);

      if (heading.tagName === "H3" && parentItem) {
        if (!sublist) {
          sublist = document.createElement("ul");
          parentItem.append(sublist);
        }
        sublist.append(item);
      } else {
        list.append(item);
        parentItem = heading.tagName === "H2" ? item : null;
        sublist = null;
      }
      return link;
    });

    details.open = sidebar.matches;
    sidebar.addEventListener("change", event => { details.open = event.matches; });
    toc.hidden = false;
    toc.addEventListener("click", event => {
      if (!sidebar.matches && event.target.closest("a")) details.open = false;
    });

    let current;
    let frame;
    function updateCurrent() {
      frame = null;
      const activationLine = parseFloat(getComputedStyle(headings[0]).scrollMarginTop) + 24;
      const next = headings.findIndex(heading => heading.getBoundingClientRect().top > activationLine);
      const active = links[next === -1 ? links.length - 1 : Math.max(0, next - 1)];
      if (active === current) return;

      if (current) current.removeAttribute("aria-current");
      active.setAttribute("aria-current", "location");
      current = active;
    }

    function queueCurrent() {
      if (frame == null) frame = requestAnimationFrame(updateCurrent);
    }

    window.addEventListener("scroll", queueCurrent, { passive: true });
    window.addEventListener("resize", queueCurrent);
    updateCurrent();
  }

  // Numbered notes are the post's footnotes; unnumbered ones are .sidenote blocks.
  function addMarginNotes() {
    const footnotes = content.querySelector(".footnotes");
    const notes = [];
    const moved = [];

    // Leave a marker behind so the element can return on narrow screens.
    function track(element) {
      const home = document.createComment("note");
      element.before(home);
      moved.push({ element, home });
    }

    content.querySelectorAll(".sidenote").forEach(note => {
      let anchor = note.previousElementSibling;
      while (anchor && anchor.matches(".sidenote")) anchor = anchor.previousElementSibling;
      notes.push({ note, anchor: anchor || note.parentElement });
      track(note);
    });

    if (footnotes) {
      const references = new Map();
      content.querySelectorAll('sup a.footnote[href^="#"]').forEach(link => {
        const id = decodeURIComponent(link.hash.slice(1));
        if (!references.has(id)) references.set(id, link);
      });
      // Move the original list so fragments and numbering stay intact.
      footnotes.querySelectorAll(":scope > ol > li[id]").forEach(note => {
        if (references.has(note.id)) notes.push({ note, anchor: references.get(note.id) });
      });
      track(footnotes);
    }
    if (!notes.length) return;

    const wide = window.matchMedia("screen and (min-width: 78em)");

    function positionNotes() {
      if (!wide.matches) return;

      const origin = margin.getBoundingClientRect().top;
      let bottom = 0;
      // Measure before writing, and keep each note below the previous one.
      const placed = notes
        .map(({ note, anchor }) => ({
          note,
          top: anchor.getBoundingClientRect().top - origin,
          height: note.getBoundingClientRect().height
        }))
        .sort((a, b) => a.top - b.top);
      placed.forEach(item => {
        item.top = Math.max(item.top, bottom);
        bottom = item.top + item.height + 18;
      });
      placed.forEach(({ note, top }) => { note.style.top = `${top}px`; });
      margin.style.height = `${bottom}px`;
    }

    function moveNotes() {
      margin.hidden = !wide.matches;
      moved.forEach(({ element, home }) => {
        if (wide.matches) margin.append(element);
        else home.after(element);
      });
      positionNotes();
    }

    const observer = new ResizeObserver(positionNotes);
    observer.observe(content);
    notes.forEach(({ note }) => observer.observe(note));
    wide.addEventListener("change", moveNotes);
    moveNotes();
  }

  addContents();
  addMarginNotes();
})();
