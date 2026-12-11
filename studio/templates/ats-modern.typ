// Modern ATS Single-Column Resume Template (Typst + Inter)
// Reads per-template formatting overrides from /config.json under template_styles.ats-modern.resume.

#let data = json("/resume.json")
#let cfg = json("/config.json")

#let clean-hex(h, fallback) = {
  let s = str(h).trim()
  if s.starts-with("#") { s = s.slice(1) }
  if s.len() == 6 { "#" + s } else { fallback }
}

#let accent = rgb(clean-hex(cfg.at("accent_color", default: "1e3a5f"), "#1e3a5f"))
#let muted = rgb(clean-hex(cfg.at("muted_color", default: "4b5563"), "#4b5563"))
#let ink-primary = rgb("#111827")
#let ink-body = rgb("#1f2937")
#let rule-color = rgb("#cbd5e1")

#let body-font = ("Inter", "Merriweather Sans", "Liberation Sans", "DejaVu Sans")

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
#let fmt = cfg.at("template_styles", default: (:)).at("ats-modern", default: (:)).at("resume", default: (:))
#let fmt-page = fmt.at("page", default: (:))
#let fmt-hdr = fmt.at("header", default: (:))
#let fmt-sec = fmt.at("sectionTitle", default: (:))
#let fmt-ent = fmt.at("entry", default: (:))
#let fmt-list = fmt.at("list", default: (:))
#let fmt-sk = fmt.at("skills", default: (:))
#let fmt-prj = fmt.at("projects", default: (:))

#let p-margin-x = float(fmt-page.at("marginX", default: 0.6)) * 1in
#let p-margin-top = float(fmt-page.at("marginTop", default: 0.5)) * 1in
#let p-margin-bottom = float(fmt-page.at("marginBottom", default: 0.52)) * 1in
#let p-body-size = float(fmt-page.at("bodyFontSize", default: 9.5)) * 1pt
#let p-leading = float(fmt-page.at("lineLeading", default: 0.64)) * 1em
#let p-par-spacing = float(fmt-page.at("paragraphSpacing", default: 0.7)) * 1em

#let h-name-size = float(fmt-hdr.at("nameSize", default: 20.5)) * 1pt
#let h-name-weight = str(fmt-hdr.at("nameWeight", default: "bold"))
#let h-name-tracking = float(fmt-hdr.at("nameTracking", default: -0.02)) * 1em
#let h-head-size = float(fmt-hdr.at("headlineSize", default: 10.5)) * 1pt
#let h-head-weight = str(fmt-hdr.at("headlineWeight", default: "medium"))
#let h-head-tracking = float(fmt-hdr.at("headlineTracking", default: 0)) * 1em
#let h-contact-size = float(fmt-hdr.at("contactSize", default: 8.7)) * 1pt
#let h-item-spacing = float(fmt-hdr.at("itemSpacing", default: 5)) * 1pt
#let h-space-after = float(fmt-hdr.at("spaceAfter", default: 6)) * 1pt

#let s-font-size = float(fmt-sec.at("fontSize", default: 9.4)) * 1pt
#let s-weight = str(fmt-sec.at("weight", default: "bold"))
#let s-tracking = float(fmt-sec.at("tracking", default: 0.09)) * 1em
#let s-space-before = float(fmt-sec.at("spaceBefore", default: 14)) * 1pt
#let s-space-after = float(fmt-sec.at("spaceAfter", default: 7)) * 1pt
#let s-rule-spacing = float(fmt-sec.at("ruleSpacing", default: 3.5)) * 1pt
#let s-rule-thickness = float(fmt-sec.at("ruleThickness", default: 0.75)) * 1pt

#let e-company-size = float(fmt-ent.at("companySize", default: 10.4)) * 1pt
#let e-company-weight = str(fmt-ent.at("companyWeight", default: "bold"))
#let e-role-size = float(fmt-ent.at("roleSize", default: 9.7)) * 1pt
#let e-role-weight = str(fmt-ent.at("roleWeight", default: "semibold"))
#let e-meta-size = float(fmt-ent.at("metaSize", default: 9.0)) * 1pt
#let e-company-spacing = float(fmt-ent.at("companySpacing", default: 15)) * 1pt
#let e-role-spacing = float(fmt-ent.at("roleSpacing", default: 10)) * 1pt
#let e-overview-spacing = float(fmt-ent.at("overviewSpacing", default: 7.5)) * 1pt

#let l-font-size = float(fmt-list.at("fontSize", default: 9.4)) * 1pt
#let l-weight = str(fmt-list.at("weight", default: "regular"))
#let l-leading = float(fmt-list.at("leading", default: 0.64)) * 1em
#let l-tracking = float(fmt-list.at("tracking", default: 0)) * 1em
#let l-space-before = float(fmt-list.at("spaceBefore", default: 5)) * 1pt
#let l-space-after = float(fmt-list.at("spaceAfter", default: 0)) * 1pt
#let l-item-spacing = float(fmt-list.at("itemSpacing", default: 5.5)) * 1pt
#let l-indent = float(fmt-list.at("indent", default: 0.75)) * 1em
#let l-marker-gap = float(fmt-list.at("markerGap", default: 1.05)) * 1em
#let l-marker-size = float(fmt-list.at("markerSize", default: 8)) * 1pt

#let sk-font-size = float(fmt-sk.at("fontSize", default: 9.4)) * 1pt
#let sk-label-weight = str(fmt-sk.at("labelWeight", default: "bold"))
#let sk-row-spacing = float(fmt-sk.at("rowSpacing", default: 4.5)) * 1pt

#let prj-title-size = float(fmt-prj.at("titleSize", default: 9.7)) * 1pt
#let prj-title-weight = str(fmt-prj.at("titleWeight", default: "bold"))
#let prj-meta-size = float(fmt-prj.at("metaSize", default: 9.0)) * 1pt
#let prj-desc-size = float(fmt-prj.at("descriptionSize", default: 9.0)) * 1pt
#let prj-desc-leading = float(fmt-prj.at("descriptionLeading", default: 0.64)) * 1em
#let prj-desc-before = float(fmt-prj.at("descriptionSpaceBefore", default: 3)) * 1pt
#let prj-desc-after = float(fmt-prj.at("descriptionSpaceAfter", default: 5)) * 1pt
#let prj-spacing = float(fmt-prj.at("projectSpacing", default: 15)) * 1pt

#let ensure-url(u) = {
  let s = str(u).trim()
  if s.starts-with("http://") or s.starts-with("https://") { s } else { "https://" + s }
}

#let clean-display-url(u) = {
  let s = str(u).trim()
  s = s.replace(regex("^https?://(www\\.)?"), "")
  if s.ends-with("/") { s = s.slice(0, s.len() - 1) }
  s
}

#let render-multiline(s) = {
  let parts = str(s).split("\n")
  parts.join(linebreak())
}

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
      align(center, text(size: 8.5pt, fill: muted)[
        #data.at("name", default: "")#h(0.5em)·#h(0.5em)#counter(page).display()
      ])
    }
  },
)

#set text(
  font: body-font,
  size: p-body-size,
  fill: ink-body,
  lang: "en",
  hyphenate: false,
  ligatures: false,
)

#set par(
  justify: false,
  leading: p-leading,
  spacing: p-par-spacing,
)

// Uppercase accented section heading with subtle divider rule
#let resume-section(title) = {
  v(s-space-before, weak: true)
  block(sticky: true, above: 0pt, below: s-space-after)[
    #stack(
      dir: ttb,
      spacing: s-rule-spacing,
      text(
        size: s-font-size,
        weight: s-weight,
        fill: accent,
        tracking: s-tracking,
      )[#upper(title)],
      ..if s-rule-thickness > 0pt {
        (line(length: 100%, stroke: s-rule-thickness + rule-color),)
      } else { () },
    )
  ]
}

// Scannable bullet list with clear indentation, marker rail, and uniform vertical rhythm
#let bullet-list(items, top-gap: auto) = {
  if items.len() > 0 {
    let before = if top-gap == auto { l-space-before } else { top-gap }
    block(above: before, below: l-space-after)[
      #pad(left: l-indent)[
        #stack(
          dir: ttb,
          spacing: l-item-spacing,
          ..items.map(item => block(breakable: false, above: 0pt, below: 0pt)[
            #set par(leading: l-leading)
            #grid(
              columns: (l-marker-gap, 1fr),
              column-gutter: 0pt,
              align: (left + top, left + top),
              [#move(dy: 0.45pt, text(size: l-marker-size, fill: muted)[•])],
              [#text(size: l-font-size, weight: l-weight, tracking: l-tracking, fill: ink-body)[#render-multiline(item)]],
            )
          ]),
        )
      ]
    ]
  }
}

// ==========================================
// HEADER (Left-aligned)
// ==========================================
#let headline = str(data.at("headline", default: "")).trim()
#let contact = data.at("contact", default: (:))
#let contact-items = ()

#let loc = str(contact.at("location", default: "")).trim()
#if loc != "" {
  contact-items.push(box[#loc])
}
#let phone = str(contact.at("phone", default: "")).trim()
#if phone != "" {
  contact-items.push(box(link("tel:" + phone)[#phone]))
}
#let email = str(contact.at("email", default: "")).trim()
#if email != "" {
  contact-items.push(box(link("mailto:" + email)[#email]))
}
#let linkedin = str(contact.at("linkedin", default: "")).trim()
#if linkedin != "" {
  contact-items.push(box(link(ensure-url(linkedin))[#clean-display-url(linkedin)]))
}
#let github = str(contact.at("github", default: "")).trim()
#if github != "" {
  contact-items.push(box(link(ensure-url(github))[#clean-display-url(github)]))
}
#let website = str(contact.at("website", default: "")).trim()
#if website != "" {
  contact-items.push(box(link(ensure-url(website))[#clean-display-url(website)]))
}

#stack(
  dir: ttb,
  spacing: h-item-spacing,
  text(
    size: h-name-size,
    weight: h-name-weight,
    fill: ink-primary,
    tracking: h-name-tracking,
  )[#data.at("name", default: "")],
  ..if headline != "" {
    (text(size: h-head-size, weight: h-head-weight, tracking: h-head-tracking, fill: accent)[#headline],)
  } else { () },
  ..if not contact-hide and contact-items.len() > 0 {
    (text(size: h-contact-size, fill: muted)[#contact-items.join([#h(0.4em)·#h(0.4em)])],)
  } else { () },
)
#if h-space-after > 0pt { v(h-space-after) }

// ==========================================
// SUMMARY
// ==========================================
#let summary = str(data.at("summary", default: "")).trim()
#if not summary-hide and summary != "" [
  #resume-section("Summary")
  #text(size: p-body-size, fill: ink-body)[#render-multiline(summary)]
]

// ==========================================
// EXPERIENCE (Company-first stacked roles)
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
    let techs = job.at("technologies", default: ())

    if j-idx > 0 { v(e-company-spacing, weak: true) }

    let render-position(pos) = {
      let p-start = str(pos.at("startDate", default: "")).trim()
      let p-end = str(pos.at("endDate", default: "")).trim()
      let p-dates = if p-start != "" and p-end != "" { p-start + " – " + p-end } else { p-start + p-end }
      let resps = pos.at("responsibilities", default: ())

      block(sticky: true, above: 0pt, below: 0pt)[
        #grid(
          columns: (1fr, auto),
          column-gutter: 10pt,
          align: (left + bottom, right + bottom),
          [#text(size: e-role-size, weight: e-role-weight, fill: accent)[#pos.at("title", default: "")]],
          [#text(size: e-meta-size, weight: "medium", fill: muted)[#p-dates]],
        )
      ]
      bullet-list(resps)
    }

    let company-row = grid(
      columns: (1fr, auto),
      column-gutter: 10pt,
      align: (left + bottom, right + bottom),
      [
        #text(size: e-company-size, weight: e-company-weight, fill: ink-primary)[#job.at("company", default: "")]
        #if not exp-hide-location and loc != "" [
          #text(size: e-meta-size, weight: "regular", fill: muted)[ — #loc]
        ]
      ],
      [
        #if not exp-hide-date and start-d != "" [
          #text(size: e-meta-size, weight: "medium", fill: muted)[#start-d – #end-d]
        ]
      ],
    )

    let company-block = block(sticky: true, above: 0pt, below: e-overview-spacing)[
      #stack(
        dir: ttb,
        spacing: 3.5pt,
        company-row,
        ..if not exp-hide-overview and overview != "" {
          (text(size: e-meta-size, fill: muted)[#render-multiline(overview)],)
        } else { () },
      )
    ]

    if positions.len() > 0 {
      let first-pos = positions.at(0)
      let first-resps = first-pos.at("responsibilities", default: ())
      if first-resps.len() <= 4 {
        block(breakable: false, above: 0pt, below: 0pt)[
          #company-block
          #render-position(first-pos)
        ]
      } else {
        company-block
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
      block(breakable: false, above: 0pt, below: 0pt)[#company-block]
    }

    if not exp-hide-tech and techs.len() > 0 {
      v(4pt)
      text(size: e-meta-size, fill: muted)[Technologies: #techs.join(", ")]
    }
  }
]

// ==========================================
// PROJECTS (Clean 2-line scannable header + airy bullets)
// ==========================================
#let visible-projects = data.at("projects", default: ()).filter(p => not p.at("hide", default: false))
#if not projects-hide and visible-projects.len() > 0 [
  #resume-section("Projects")
  #for (p-idx, proj) in visible-projects.enumerate() {
    if p-idx > 0 { v(prj-spacing, weak: true) }
    let techs = proj.at("technologies", default: ())
    let web-url = str(proj.at("url", default: "")).trim()
    let gh-url = str(proj.at("github", default: "")).trim()
    let desc = str(proj.at("description", default: "")).trim()
    let items = proj.at("items", default: ())

    let proj-links = ()
    if web-url != "" { proj-links.push(link(ensure-url(web-url))[#clean-display-url(web-url)]) }
    if gh-url != "" { proj-links.push(link(ensure-url(gh-url))[#clean-display-url(gh-url)]) }

    block(breakable: false, above: 0pt, below: 0pt)[
      #block(sticky: true, above: 0pt, below: 0pt)[
        #grid(
          columns: (1fr, auto),
          column-gutter: 10pt,
          align: (left + top, right + top),
          [
            #text(size: prj-title-size, weight: prj-title-weight, fill: ink-primary)[#proj.at("name", default: "")]
            #if techs.len() > 0 [
              #text(size: prj-meta-size, fill: muted)[ · #techs.join(", ")]
            ]
          ],
          [
            #if proj-links.len() > 0 [
              #text(size: prj-meta-size, fill: accent)[#proj-links.join([ · ])]
            ]
          ],
        )
        #if desc != "" [
          #block(above: prj-desc-before, below: 0pt)[
            #set par(leading: prj-desc-leading)
            #text(size: prj-desc-size, fill: muted)[#render-multiline(desc)]
          ]
        ]
      ]
      #if desc != "" {
        bullet-list(items, top-gap: prj-desc-after)
      } else {
        bullet-list(items)
      }
    ]
  }
]

// ==========================================
// SKILLS (Categorized lines with clear row separation)
// ==========================================
#let raw-skills = data.at("skills", default: ())
#if not skills-hide and raw-skills.len() > 0 [
  #resume-section("Skills")
  #let categories = ()
  #for sk in raw-skills {
    let cat-name = if type(sk) == dictionary { sk.at("category", default: "Other") } else { "Other" }
    let sk-name = if type(sk) == dictionary { sk.at("name", default: "") } else if type(sk) == array { sk.at(0, default: "") } else { str(sk) }
    if sk-name != "" {
      let idx = categories.position(c => c.name == cat-name)
      if idx == none {
        categories.push((name: cat-name, values: (sk-name,)))
      } else {
        categories.at(idx).values.push(sk-name)
      }
    }
  }
  #for (c-idx, c) in categories.enumerate() {
    if c-idx > 0 { v(sk-row-spacing, weak: true) }
    block(breakable: false)[
      #text(size: sk-font-size, weight: sk-label-weight, fill: ink-primary)[#c.name: ]#text(size: sk-font-size, fill: ink-body)[#c.values.join(", ")]
    ]
  }
]

// ==========================================
// EDUCATION
// ==========================================
#let visible-edu = data.at("education", default: ()).filter(e => not e.at("hide", default: false))
#if not education-hide and visible-edu.len() > 0 [
  #resume-section("Education")
  #for (e-idx, edu) in visible-edu.enumerate() {
    if e-idx > 0 { v(7pt) }
    let inst = str(edu.at("institution", default: "")).trim()
    let college = str(edu.at("college", default: "")).trim()
    let edu-loc = str(edu.at("location", default: "")).trim()
    let inst-line = if college != "" { inst + ", " + college } else { inst }
    if edu-loc != "" { inst-line = inst-line + " — " + edu-loc }

    let start-d = str(edu.at("startDate", default: "")).trim()
    let end-d = str(edu.at("endDate", default: "")).trim()
    let dates = if start-d != "" and end-d != "" { start-d + " – " + end-d } else { start-d + end-d }
    let deg = str(edu.at("degree", default: "")).trim()
    let field = str(edu.at("fieldOfStudy", default: "")).trim()
    let gpa = str(edu.at("gpa", default: "")).trim()

    let primary-deg = if deg != "" and field != "" { deg + " in " + field } else if deg != "" { deg } else { inst-line }
    if gpa != "" and deg != "" { primary-deg = primary-deg + " · GPA: " + gpa }

    block(breakable: false)[
      #grid(
        columns: (1fr, auto),
        column-gutter: 10pt,
        align: (left + top, right + top),
        [#text(size: e-role-size, weight: "bold", fill: ink-primary)[#primary-deg]],
        [#text(size: e-meta-size, weight: "medium", fill: muted)[#dates]],
      )
      #if deg != "" and inst-line != "" [
        #v(2.5pt)
        #text(size: 9.2pt, fill: rgb("#374151"))[#inst-line]
      ]
    ]
  }
]
