(function () {
  var printBtn = document.getElementById("imprimir");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      window.print();
    });
  }

  var sectionLinks = Array.prototype.slice.call(
    document.querySelectorAll('.nav a[href^="#"]')
  );
  var sections = sectionLinks
    .map(function (link) {
      var id = (link.getAttribute("href") || "").slice(1);
      return id ? document.getElementById(id) : null;
    })
    .filter(Boolean)
    .sort(function (a, b) {
      return a.offsetTop - b.offsetTop;
    });

  function setActive(id) {
    sectionLinks.forEach(function (link) {
      if (link.getAttribute("href") === "#" + id) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function idFromHash() {
    var hash = (location.hash || "").replace(/^#/, "");
    if (hash && document.getElementById(hash)) return hash;
    return "";
  }

  function idFromScroll() {
    if (!sections.length) return "capa";
    var marker = window.scrollY + 96;
    var current = sections[0].id;
    sections.forEach(function (section) {
      if (section.offsetTop <= marker) current = section.id;
    });
    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 4) {
      current = sections[sections.length - 1].id;
    }
    return current;
  }

  function updateActive() {
    setActive(idFromHash() || idFromScroll());
  }

  sectionLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      var id = (link.getAttribute("href") || "").slice(1);
      if (id) setActive(id);
    });
  });

  window.addEventListener("hashchange", updateActive);
  window.addEventListener("scroll", updateActive, { passive: true });
  window.addEventListener("resize", updateActive);
  updateActive();
})();
