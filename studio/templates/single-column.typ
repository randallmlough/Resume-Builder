// Single-column Resume Template (Typst + Merriweather / Merriweather Sans)
// Reads per-template formatting overrides from /config.json under template_styles.single-column.resume.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1f79c7"), "#1f79c7"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "5a5a5a"), "#5a5a5a"))
#let ink = rgb("#141414")
#let rule-color = rgb("#2b2b2b")

#let body-font = ("Merriweather Sans", "Liberation Sans", "DejaVu Sans")
#let heading-font = ("Merriweather", "Liberation Serif", "DejaVu Serif")

#let page-marker-hide = cfg.at("page_marker", default: (:)).at("hide", default: false)
#let contact-hide = cfg.at("contact", default: (:)).at("hide", default: false)
#let summary-hide = cfg.at("summary", default: (:)).at("hide", default: false)
#let skills-hide = cfg.at("skills", default: (:)).at("hide", default: false)
#let projects-hide = cfg.at("projects", default: (:)).at("hide", default: false)
#let education-hide = cfg.at("education", default: (:)).at("hide", default: false)

#let exp-cfg = cfg.at("experience", default: (:))
#let exp-hide = exp-cfg.at("hide", default: false)
#let exp-hide-overview = exp-cfg.at("hide_overview", default: false)
#let exp-hide-location = exp-cfg.at("hide_location", default: false)
#let exp-hide-date = exp-cfg.at("hide_date", default: true)
#let exp-hide-tech = exp-cfg.at("hide_technologies", default: true)

// Per-template formatting tokens
#let fmt = cfg.at("template_styles", default: (:)).at("single-column", default: (:)).at("resume", default: (:))
#let fmt-page = fmt.at("page", default: (:))
#let fmt-hdr = fmt.at("header", default: (:))
#let fmt-sec = fmt.at("sectionTitle", default: (:))
#let fmt-ent = fmt.at("entry", default: (:))
#let fmt-list = fmt.at("list", default: (:))
#let fmt-sk = fmt.at("skills", default: (:))
#let fmt-prj = fmt.at("projects", default: (:))

#let p-margin-x = float(fmt-page.at("marginX", default: 0.52)) * 1in
#let p-margin-top = float(fmt-page.at("marginTop", default: 0.52)) * 1in
#let p-margin-bottom = float(fmt-page.at("marginBottom", default: 0.54)) * 1in
#let p-body-size = float(fmt-page.at("bodyFontSize", default: 9.6)) * 1pt
#let p-leading = float(fmt-page.at("lineLeading", default: 0.46)) * 1em
#let p-par-spacing = float(fmt-page.at("paragraphSpacing", default: 0.55)) * 1em

#let h-name-size = float(fmt-hdr.at("nameSize", default: 24.5)) * 1pt
#let h-name-weight = str(fmt-hdr.at("nameWeight", default: "bold"))
#let h-name-tracking = float(fmt-hdr.at("nameTracking", default: 0)) * 1em
#let h-head-size = float(fmt-hdr.at("headlineSize", default: 10.5)) * 1pt
#let h-head-weight = str(fmt-hdr.at("headlineWeight", default: "medium"))
#let h-head-tracking = float(fmt-hdr.at("headlineTracking", default: 0)) * 1em
#let h-contact-size = float(fmt-hdr.at("contactSize", default: 9.4)) * 1pt
#let h-item-spacing = float(fmt-hdr.at("itemSpacing", default: 5.5)) * 1pt
#let h-space-after = float(fmt-hdr.at("spaceAfter", default: 2)) * 1pt

#let s-font-size = float(fmt-sec.at("fontSize", default: 11.6)) * 1pt
#let s-weight = str(fmt-sec.at("weight", default: "regular"))
#let s-tracking = float(fmt-sec.at("tracking", default: 0)) * 1em
#let s-space-before = float(fmt-sec.at("spaceBefore", default: 19)) * 1pt
#let s-space-after = float(fmt-sec.at("spaceAfter", default: 8.5)) * 1pt
#let s-rule-spacing = float(fmt-sec.at("ruleSpacing", default: 2.8)) * 1pt
#let s-rule-thickness = float(fmt-sec.at("ruleThickness", default: 0.55)) * 1pt

#let e-company-size = float(fmt-ent.at("companySize", default: 11.8)) * 1pt
#let e-company-weight = str(fmt-ent.at("companyWeight", default: "bold"))
#let e-role-size = float(fmt-ent.at("roleSize", default: 9.7)) * 1pt
#let e-role-weight = str(fmt-ent.at("roleWeight", default: "bold"))
#let e-meta-size = float(fmt-ent.at("metaSize", default: 8.7)) * 1pt
#let e-company-spacing = float(fmt-ent.at("companySpacing", default: 16.5)) * 1pt
#let e-role-spacing = float(fmt-ent.at("roleSpacing", default: 10)) * 1pt
#let e-overview-gap-raw = float(fmt-ent.at("overviewSpacing", default: 9.5))
#let e-overview-spacing = e-overview-gap-raw * 1pt
#let e-no-overview-spacing = calc.min(e-overview-gap-raw, 6.5) * 1pt

#let l-font-size = float(fmt-list.at("fontSize", default: 9.5)) * 1pt
#let l-weight = str(fmt-list.at("weight", default: "regular"))
#let l-leading = float(fmt-list.at("leading", default: 0.38)) * 1em
#let l-tracking = float(fmt-list.at("tracking", default: 0)) * 1em
#let l-space-before = float(fmt-list.at("spaceBefore", default: 5.5)) * 1pt
#let l-space-after = float(fmt-list.at("spaceAfter", default: 0)) * 1pt
#let l-item-spacing = float(fmt-list.at("itemSpacing", default: 7)) * 1pt
#let l-indent = float(fmt-list.at("indent", default: 0.85)) * 1em
#let l-marker-gap = float(fmt-list.at("markerGap", default: 0.55)) * 1em
#let l-marker-radius = calc.max(0.8, float(fmt-list.at("markerSize", default: 7)) * 0.19) * 1pt

#let sk-font-size = float(fmt-sk.at("fontSize", default: 9.5)) * 1pt
#let sk-label-weight = str(fmt-sk.at("labelWeight", default: "bold"))
#let sk-row-spacing = float(fmt-sk.at("rowSpacing", default: 4.8)) * 1pt

#let prj-title-size = float(fmt-prj.at("titleSize", default: 9.8)) * 1pt
#let prj-title-weight = str(fmt-prj.at("titleWeight", default: "bold"))
#let prj-meta-size = float(fmt-prj.at("metaSize", default: 9.1)) * 1pt
#let prj-desc-size = float(fmt-prj.at("descriptionSize", default: 8.8)) * 1pt
#let prj-desc-leading = float(fmt-prj.at("descriptionLeading", default: 0.54)) * 1em
#let prj-desc-before = float(fmt-prj.at("descriptionSpaceBefore", default: 2.5)) * 1pt
#let prj-desc-after = float(fmt-prj.at("descriptionSpaceAfter", default: 3)) * 1pt
#let prj-spacing = float(fmt-prj.at("projectSpacing", default: 13)) * 1pt

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let render-multiline(s) = {
  let parts = str(s).replace("\r\n", "\n").trim().split("\n")
  parts.join(linebreak())
}

// Subtle inline separator used across header, company metadata, projects, and footer
#let sep = [#h(0.45em)#text(fill: muted)[|]#h(0.45em)]

// Crisp solid bullet optically centered on the first line's x-height
#let bullet-marker = pad(top: l-font-size * 0.32, circle(radius: l-marker-radius, fill: ink))

#set document(
  title: data.at("name", default: "Resume") + " — Resume",
  author: data.at("name", default: ""),
)

#set page(
  paper: "us-letter",
  margin: (left: p-margin-x, right: p-margin-x, top: p-margin-top, bottom: p-margin-bottom),
  footer-descent: 0.16in,
  footer: context {
    if not page-marker-hide and counter(page).get().first() > 1 {
      align(center, text(size: 8.6pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)|#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: p-body-size,
  fill: ink,
  lang: "en",
  hyphenate: false,
)

#set par(
  justify: false,
  leading: p-leading,
  spacing: p-par-spacing,
)

// Section heading with Merriweather small-caps + configurable rule underneath
#let resume-section(title) = {
  v(s-space-before, weak: true)
  block(sticky: true, above: 0pt, below: s-space-after)[
    #stack(
      dir: ttb,
      spacing: s-rule-spacing,
      text(
        font: heading-font,
        size: s-font-size,
        weight: s-weight,
        tracking: s-tracking,
        fill: ink,
      )[#smallcaps(title)],
      ..if s-rule-thickness > 0pt {
        (line(length: 100%, stroke: s-rule-thickness + rule-color),)
      } else { () },
    )
  ]
}

// Clean bullet list: tight wrapped lines within an item, clear separation between items,
// and a crisp marker pinned optically to the first line's x-height.
#let bullet-list(items, top-gap: auto) = {
  let clean = items.map(s => str(s).trim()).filter(s => s != "")
  if clean.len() > 0 {
    let before = if top-gap == auto { l-space-before } else { top-gap }
    block(above: before, below: l-space-after)[
      #set text(size: l-font-size, weight: l-weight, tracking: l-tracking)
      #set par(leading: l-leading)
      #list(
        marker: bullet-marker,
        indent: l-indent,
        body-indent: l-marker-gap,
        tight: false,
        spacing: l-item-spacing,
        ..clean.map(item => render-multiline(item))
      )
    ]
  }
}

// ==========================================
// HEADER
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()
#if not contact-hide {
  let loc = str(contact.at("location", default: "")).trim()
  if loc != "" {
    contact-items.push(box[#loc])
  }
  let phone = str(contact.at("phone", default: "")).trim()
  if phone != "" {
    contact-items.push(box(link("tel:" + phone)[#phone]))
  }
  let email = str(contact.at("email", default: "")).trim()
  if email != "" {
    contact-items.push(box(link("mailto:" + email)[#email]))
  }
  let linkedin = str(contact.at("linkedin", default: "")).trim()
  if linkedin != "" {
    contact-items.push(box(link(ensure-url(linkedin))[LinkedIn]))
  }
  let github = str(contact.at("github", default: "")).trim()
  if github != "" {
    contact-items.push(box(link(ensure-url(github))[GitHub]))
  }
  let website = str(contact.at("website", default: "")).trim()
  if website != "" {
    contact-items.push(box(link(ensure-url(website))[Website]))
  }
}

#align(center)[
  #stack(
    dir: ttb,
    spacing: h-item-spacing,
    text(
      font: heading-font,
      size: h-name-size,
      weight: h-name-weight,
      tracking: h-name-tracking,
      fill: accent,
    )[#smallcaps(data.at("name", default: ""))],
    ..if headline != "" {
      (text(size: h-head-size, weight: h-head-weight, tracking: h-head-tracking, fill: muted)[#headline],)
    } else { () },
    ..if contact-items.len() > 0 {
      (text(size: h-contact-size)[#contact-items.join(sep)],)
    } else { () },
  )
]
#if h-space-after > 0pt { v(h-space-after) }

// ==========================================
// OVERVIEW
// ==========================================
#let summary = str(data.at("summary", default: "")).trim()
#if not summary-hide and summary != "" [
  #resume-section("Overview")
  #text(size: p-body-size)[#render-multiline(summary)]
]

// ==========================================
// EXPERIENCE
// ==========================================
#let visible-exp = data.at("experience", default: ()).filter(j => not j.at("hide", default: false))
#if not exp-hide and visible-exp.len() > 0 [
  #resume-section("Experience")
  #for (j-idx, job) in visible-exp.enumerate() {
    let loc = str(job.at("location", default: "")).trim()
    let start-d = str(job.at("startDate", default: "")).trim()
    let end-d = str(job.at("endDate", default: "")).trim()
    let overview = str(job.at("overview", default: "")).trim()
    let positions = job.at("positions", default: ())
    let techs = job.at("technologies", default: ()).map(t => str(t).trim()).filter(t => t != "")

    if j-idx > 0 { v(e-company-spacing, weak: true) }

    // Helper to render one position
    let render-position(pos) = {
      let p-start = str(pos.at("startDate", default: "")).trim()
      let p-end = str(pos.at("endDate", default: "")).trim()
      let p-dates = if p-start != "" and p-end != "" { p-start + " – " + p-end } else { p-start + p-end }
      let resps = pos.at("responsibilities", default: ())

      block(sticky: true, above: 0pt, below: 0pt)[
        #grid(
          columns: (1fr, auto),
          column-gutter: 8pt,
          align: (left + bottom, right + bottom),
          [#text(size: e-role-size, weight: e-role-weight, style: "italic")[#pos.at("title", default: "")]],
          [#text(size: e-meta-size, style: "italic", fill: muted)[#p-dates]],
        )
      ]
      bullet-list(resps)
    }

    let has-overview = not exp-hide-overview and overview != ""
    let company-header = block(
      sticky: true,
      above: 0pt,
      below: if has-overview { e-overview-spacing } else { e-no-overview-spacing },
    )[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [
          #text(size: e-company-size, weight: e-company-weight, fill: accent)[#job.at("company", default: "")]
          #if not exp-hide-location and loc != "" [
            #text(size: e-meta-size, fill: muted)[#h(0.45em)|#h(0.45em)#loc]
          ]
        ],
        [
          #if not exp-hide-date and start-d != "" [
            #let c-dates = if end-d != "" { start-d + " – " + end-d } else { start-d }
            #text(size: e-meta-size, style: "italic", fill: muted)[#c-dates]
          ]
        ],
      )
      #if has-overview [
        #block(above: 6.5pt, below: 0pt)[
          #set par(leading: 0.42em)
          #text(size: e-meta-size, fill: muted)[#render-multiline(overview)]
        ]
      ]
    ]

    // Keep company header + first role together so a company never orphans near the bottom of a page.
    if positions.len() > 0 {
      let first-pos = positions.at(0)
      let first-resps = first-pos.at("responsibilities", default: ())
      let keep-all-first = first-resps.len() <= 5
      if keep-all-first {
        block(breakable: false, above: 0pt, below: 0pt)[
          #company-header
          #render-position(first-pos)
        ]
      } else {
        company-header
        render-position(first-pos)
      }
      for pos in positions.slice(1) {
        v(e-role-spacing, weak: true)
        let resps = pos.at("responsibilities", default: ())
        if resps.len() <= 4 {
          block(breakable: false, above: 0pt, below: 0pt)[#render-position(pos)]
        } else {
          render-position(pos)
        }
      }
    } else {
      block(breakable: false, above: 0pt, below: 0pt)[#company-header]
    }

    if not exp-hide-tech and techs.len() > 0 {
      v(4.5pt, weak: true)
      text(size: e-meta-size, style: "italic", fill: muted)[Technologies: #techs.join(", ")]
    }
  }
]

// ==========================================
// PROJECTS
// ==========================================
#let visible-projects = data.at("projects", default: ()).filter(p => not p.at("hide", default: false))
#if not projects-hide and visible-projects.len() > 0 [
  #resume-section("Projects")
  #for (p-idx, proj) in visible-projects.enumerate() {
    if p-idx > 0 { v(prj-spacing, weak: true) }
    let techs = proj.at("technologies", default: ()).map(t => str(t).trim()).filter(t => t != "")
    let web-url = str(proj.at("url", default: "")).trim()
    let gh-url = str(proj.at("github", default: "")).trim()
    let desc = str(proj.at("description", default: "")).trim()
    let items = proj.at("items", default: ())
    let links = ()
    if web-url != "" {
      links.push(link(ensure-url(web-url))[#text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent)[Website]]])
    }
    if gh-url != "" {
      links.push(link(ensure-url(gh-url))[#text(fill: accent)[#underline(offset: 1.8pt, stroke: 0.45pt + accent)[GitHub]]])
    }

    block(sticky: true, above: 0pt, below: 0pt)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [
          #text(size: prj-title-size, weight: prj-title-weight)[#proj.at("name", default: "")]
          #if techs.len() > 0 [
            #sep#text(size: prj-meta-size, style: "italic", fill: muted)[#techs.join(", ")]
          ]
        ],
        [#text(size: prj-meta-size)[#links.join(sep)]],
      )
      #if desc != "" [
        #block(above: prj-desc-before, below: 0pt)[
          #set par(leading: prj-desc-leading)
          #text(size: prj-desc-size, fill: muted)[#render-multiline(desc)]
        ]
      ]
    ]
    if desc != "" {
      bullet-list(items, top-gap: prj-desc-after)
    } else {
      bullet-list(items)
    }
  }
]

// ==========================================
// TECHNICAL SKILLS
// ==========================================
#let raw-skills = data.at("skills", default: ())
#if not skills-hide and raw-skills.len() > 0 [
  #resume-section("Technical Skills")
  #let categories = ()
  #for sk in raw-skills {
    let cat-name = if type(sk) == dictionary { str(sk.at("category", default: "Other")).trim() } else { "Other" }
    let sk-name = if type(sk) == dictionary { str(sk.at("name", default: "")).trim() } else if type(sk) == array { str(sk.at(0, default: "")).trim() } else { str(sk).trim() }
    if sk-name != "" {
      let idx = categories.position(c => c.name == cat-name)
      if idx == none {
        categories.push((name: cat-name, values: (sk-name,)))
      } else {
        categories.at(idx).values.push(sk-name)
      }
    }
  }
  #block(above: 0pt, below: 0pt)[
    #set par(leading: 0.40em)
    #grid(
      columns: (auto, 1fr),
      column-gutter: 1.1em,
      row-gutter: sk-row-spacing,
      align: (left + top, left + top),
      ..categories.map(c => (
        text(size: sk-font-size, weight: sk-label-weight)[#c.name:],
        text(size: sk-font-size)[#c.values.join(", ")],
      )).flatten()
    )
  ]
]

// ==========================================
// EDUCATION
// ==========================================
#let visible-edu = data.at("education", default: ()).filter(e => not e.at("hide", default: false))
#if not education-hide and visible-edu.len() > 0 [
  #resume-section("Education")
  #for (e-idx, edu) in visible-edu.enumerate() {
    if e-idx > 0 { v(7.5pt, weak: true) }
    let inst = str(edu.at("institution", default: "")).trim()
    let college = str(edu.at("college", default: "")).trim()
    let title-text = if college != "" { inst + ", " + college } else { inst }
    let start-d = str(edu.at("startDate", default: "")).trim()
    let end-d = str(edu.at("endDate", default: "")).trim()
    let dates = if start-d != "" and end-d != "" { start-d + " – " + end-d } else { start-d + end-d }
    let deg = str(edu.at("degree", default: "")).trim()
    let gpa = str(edu.at("gpa", default: "")).trim()
    let deg-text = if gpa != "" { deg + "; GPA: " + gpa } else { deg }

    block(breakable: false, above: 0pt, below: 0pt)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 8pt,
        align: (left + bottom, right + bottom),
        [#text(size: 10pt, weight: "bold")[#title-text]],
        [#text(size: e-meta-size, style: "italic", fill: muted)[#dates]],
      )
      #v(4.8pt, weak: true)
      #text(size: e-role-size, style: "italic")[#deg-text]
    ]
  }
]
