# Hand-drawn guardians and raiders in the garden style: ink outlines (#2A2418), a wobble filter
# (FIDX-w), shading on the lower right, round friendly eyes. Guardian box 200 x 260, feet at y 252,
# arms pivot at (70,150) and (130,150), eyes near (97,95). Raider box 180 x 112, base y 106, facing left.
INK = '#2A2418'
def eyes(x1, x2, y, r=7, look=-3, angry=True, cls='th-eyes'):
    s = f'<g class="{cls}">'
    for x in (x1, x2):
        s += f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r+1}" fill="#F1E7D2" stroke="{INK}" stroke-width="1.8"></ellipse>'
        s += f'<circle cx="{x+look}" cy="{y+2}" r="{r*0.52:.1f}" fill="#1E1A14"></circle><circle cx="{x+look-1}" cy="{y+0.5}" r="1.1" fill="#FBF3E2"></circle>'
    s += '</g>'
    if angry:
        s += f'<path d="M{x1-12} {y-14} L{x1+8} {y-6} M{x2+12} {y-14} L{x2-8} {y-6}" stroke="#1E1A14" stroke-width="3.2" stroke-linecap="round"></path>'
    return s
def shadow(rx=72):
    return f'<ellipse cx="100" cy="252" rx="{rx}" ry="8" fill="#14110C" opacity="0.28"></ellipse>'
def outline(d, w=2.4):
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" filter="url(#FIDX-w)"></path>'
def grin(y=114):
    return f'<path d="M84 {y} Q97 {y-8} 110 {y}" stroke="#1E1A14" stroke-width="2.8" fill="none" stroke-linecap="round"></path>'

G = {}

# Codling Moth Queen: a fuzzy moth with big dusty wings (the arms), feathery antennae and a crown
body = 'M74 120 C70 160 76 220 100 246 C124 220 130 160 126 120 C120 102 80 102 74 120 Z'
G['moth'] = shadow(60) + '<g class="th-body">' + \
  '<g class="th-armL"><path d="M74 140 C40 96 6 100 8 140 C10 170 40 196 76 176 Z" fill="#B59E7E" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M70 180 C44 200 24 226 40 238 C56 246 72 222 80 196 Z" fill="#9C8466" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><circle cx="38" cy="136" r="9" fill="#6E5A44" stroke="#2A2418" stroke-width="1.6"></circle><circle cx="38" cy="136" r="3.5" fill="#E3B341"></circle><path d="M20 120 q8 -6 18 -2 M18 156 q10 4 20 0" stroke="#D9C8A6" stroke-width="2" fill="none" stroke-linecap="round"></path></g>' + \
  '<g class="th-armR"><path d="M126 140 C160 96 194 100 192 140 C190 170 160 196 124 176 Z" fill="#B59E7E" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M130 180 C156 200 176 226 160 238 C144 246 128 222 120 196 Z" fill="#9C8466" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><circle cx="162" cy="136" r="9" fill="#6E5A44" stroke="#2A2418" stroke-width="1.6"></circle><circle cx="162" cy="136" r="3.5" fill="#E3B341"></circle><path d="M180 120 q-8 -6 -18 -2 M182 156 q-10 4 -20 0" stroke="#D9C8A6" stroke-width="2" fill="none" stroke-linecap="round"></path></g>' + \
  f'<path d="{body}" fill="#8C7356"></path><path d="M112 118 C122 150 120 210 100 240 C116 214 126 160 120 122 Z" fill="#6E5A44" opacity="0.7"></path>' + \
  '<path d="M80 150 Q100 158 120 150 M78 176 Q100 186 122 176 M84 204 Q100 212 116 204" stroke="#6E5A44" stroke-width="3" fill="none" stroke-linecap="round"></path>' + \
  outline(body) + \
  '<g class="th-head">' + \
  '<g class="th-tuft"><path d="M84 58 C76 36 64 26 52 24 M116 58 C124 36 136 26 148 24" stroke="#2A2418" stroke-width="2.4" fill="none" stroke-linecap="round"></path><path d="M60 26 l-2 -8 M66 30 l2 -8 M72 36 l4 -7 M140 26 l2 -8 M134 30 l-2 -8 M128 36 l-4 -7" stroke="#2A2418" stroke-width="1.8" stroke-linecap="round"></path></g>' + \
  '<path d="M60 92 C58 66 76 54 100 54 C124 54 142 66 140 92 C140 112 122 124 100 124 C78 124 60 112 60 92 Z" fill="#C9B590" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round"></path>' + \
  '<path d="M64 76 q6 -4 10 0 q6 -5 10 0 M116 74 q6 -5 10 0 q5 -4 10 0" stroke="#A8936E" stroke-width="2" fill="none" stroke-linecap="round"></path>' + \
  '<path d="M80 58 L84 40 L92 52 L100 36 L108 52 L116 40 L120 58 Z" fill="#E3B341" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><circle cx="100" cy="47" r="3" fill="#D9707A" stroke="#2A2418" stroke-width="1.2"></circle>' + \
  eyes(82, 116, 92) + grin(112) + '<ellipse cx="68" cy="104" rx="6" ry="3" fill="#D9806E" opacity="0.35"></ellipse></g></g>'

# Blanketweed: a dripping mat of pond weed with strands for arms
bw = 'M44 246 C30 200 40 140 62 104 C76 80 124 80 138 104 C160 140 170 200 156 246 Z'
G['blanketweed'] = shadow(80) + '<g class="th-body">' + \
  '<g class="th-armL"><path d="M66 140 C44 140 24 150 14 172 C10 184 18 190 24 182 C30 172 40 166 50 168 C42 180 40 196 46 204 C52 210 58 200 58 192 C60 180 64 168 74 160 Z" fill="#5E7E3C" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path></g>' + \
  '<g class="th-armR"><path d="M134 140 C156 140 176 150 186 172 C190 184 182 190 176 182 C170 172 160 166 150 168 C158 180 160 196 154 204 C148 210 142 200 142 192 C140 180 136 168 126 160 Z" fill="#5E7E3C" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path></g>' + \
  f'<path d="{bw}" fill="#6F8F4A"></path><path d="M132 100 C158 140 166 200 154 244 L140 244 C150 200 146 140 124 104 Z" fill="#4E6B34" opacity="0.6"></path>' + \
  '<path d="M60 140 C66 180 60 210 66 240 M84 120 C90 170 82 200 88 244 M116 120 C110 170 120 200 112 244 M140 140 C134 180 142 210 136 240" stroke="#86A259" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.8"></path>' + \
  '<path d="M48 240 q4 10 0 14 M70 246 q3 8 0 12 M130 246 q-3 8 0 12 M152 240 q-4 10 0 14" stroke="#4E6B34" stroke-width="3" fill="none" stroke-linecap="round"></path>' + \
  outline(bw) + '<g class="th-head"><g class="th-tuft"><path d="M78 88 C74 70 80 58 90 52 M100 84 C100 66 104 54 112 48 M120 88 C126 72 134 64 142 62" stroke="#86A259" stroke-width="3" fill="none" stroke-linecap="round"></path></g>' + \
  eyes(82, 116, 104, 7, -2, False) + '<path d="M70 92 Q82 88 92 94 M106 94 Q116 88 128 92" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path>' + \
  '<path d="M86 126 Q98 120 110 126" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path><path d="M96 128 q2 8 0 12" stroke="#9CC4D6" stroke-width="3" stroke-linecap="round"></path></g></g>'

# Old Briar: a gnarled bramble elder with a woody body, thorny arms and a beard of vines
br = 'M78 110 C70 150 72 210 80 246 L120 246 C128 210 130 150 122 110 Z'
G['briar'] = shadow(70) + '<g class="th-body">' + \
  '<g class="th-armL"><path d="M76 146 C52 140 30 124 16 98 C12 90 20 86 24 92 C34 108 50 120 72 126 Z" fill="#7A5A3C" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M30 104 l-8 2 M44 118 l-6 6 M58 126 l-2 8 M22 96 l-6 -4" stroke="#2A2418" stroke-width="2" stroke-linecap="round"></path><circle cx="18" cy="90" r="5" fill="#8E3B5A" stroke="#2A2418" stroke-width="1.4"></circle><circle cx="26" cy="86" r="4" fill="#B04A6E" stroke="#2A2418" stroke-width="1.4"></circle></g>' + \
  '<g class="th-armR"><path d="M124 146 C148 140 170 124 184 98 C188 90 180 86 176 92 C166 108 150 120 128 126 Z" fill="#7A5A3C" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M170 104 l8 2 M156 118 l6 6 M142 126 l2 8 M178 96 l6 -4" stroke="#2A2418" stroke-width="2" stroke-linecap="round"></path><circle cx="182" cy="90" r="5" fill="#8E3B5A" stroke="#2A2418" stroke-width="1.4"></circle></g>' + \
  '<path d="M84 242 C74 248 62 250 50 252 M116 242 C126 248 138 250 150 252" stroke="#5E4A32" stroke-width="6" fill="none" stroke-linecap="round"></path>' + \
  f'<path d="{br}" fill="#7A5A3C"></path><path d="M112 112 C124 150 124 210 118 244 L104 244 C112 210 114 150 106 112 Z" fill="#5E4430" opacity="0.7"></path>' + \
  '<path d="M90 150 q4 20 -2 40 M110 170 q-4 20 2 40 M96 214 q6 10 2 24" stroke="#5E4430" stroke-width="2.4" fill="none" stroke-linecap="round"></path><ellipse cx="104" cy="190" rx="6" ry="9" fill="#5E4430" stroke="#2A2418" stroke-width="1.4"></ellipse>' + \
  outline(br) + '<g class="th-head"><g class="th-tuft"><path d="M66 70 C56 52 60 36 72 28 M134 70 C144 52 140 36 128 28 M100 56 C98 40 104 28 112 22" stroke="#6E8C46" stroke-width="3.4" fill="none" stroke-linecap="round"></path><path d="M68 44 l-8 -2 M64 56 l-8 2 M132 44 l8 -2 M136 56 l8 2 M104 36 l8 -2" stroke="#2A2418" stroke-width="1.8" stroke-linecap="round"></path><circle cx="72" cy="28" r="5" fill="#B04A6E" stroke="#2A2418" stroke-width="1.4"></circle><circle cx="112" cy="22" r="5" fill="#8E3B5A" stroke="#2A2418" stroke-width="1.4"></circle></g>' + \
  '<path d="M58 90 C56 64 76 54 100 54 C124 54 144 64 142 90 C142 108 124 118 100 118 C76 118 58 108 58 90 Z" fill="#9A7650" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round"></path>' + \
  '<path d="M66 70 q8 4 14 0 M120 70 q8 4 14 0" stroke="#7A5A3C" stroke-width="2" fill="none" stroke-linecap="round"></path>' + eyes(82, 116, 88, 6.5) + \
  '<path d="M70 104 C74 130 86 142 100 146 C114 142 126 130 130 104 C120 112 80 112 70 104 Z" fill="#6E8C46" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M86 116 l-2 14 M100 118 l0 18 M114 116 l2 14" stroke="#4E6B34" stroke-width="2" stroke-linecap="round"></path>' + \
  '<path d="M88 106 Q100 100 112 106" stroke="#1E1A14" stroke-width="2.6" fill="none" stroke-linecap="round"></path></g></g>'

# The Gale: a puffed-up storm cloud with gusting swirl arms
cl = 'M42 196 C22 196 18 166 40 160 C34 132 64 118 80 134 C84 108 120 104 128 128 C146 112 176 126 168 154 C190 158 186 196 164 196 Z'
G['gale'] = '<ellipse cx="100" cy="252" rx="50" ry="6" fill="#14110C" opacity="0.18"></ellipse><g class="th-body">' + \
  '<g class="th-armL"><path d="M54 170 C30 168 12 150 18 130 C22 118 36 116 42 126 C46 134 38 140 34 136" stroke="#E9EEF0" stroke-width="7" fill="none" stroke-linecap="round"></path><path d="M54 170 C30 168 12 150 18 130 C22 118 36 116 42 126 C46 134 38 140 34 136" stroke="#2A2418" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.6"></path></g>' + \
  '<g class="th-armR"><path d="M146 170 C170 168 188 150 182 130 C178 118 164 116 158 126 C154 134 162 140 166 136" stroke="#E9EEF0" stroke-width="7" fill="none" stroke-linecap="round"></path><path d="M146 170 C170 168 188 150 182 130 C178 118 164 116 158 126 C154 134 162 140 166 136" stroke="#2A2418" stroke-width="1.8" fill="none" stroke-linecap="round" opacity="0.6"></path></g>' + \
  '<path d="M60 206 q-6 18 4 30 M100 208 q-8 20 2 34 M140 206 q6 18 -4 30" stroke="#9CB4C4" stroke-width="3" fill="none" stroke-linecap="round" stroke-dasharray="6 6"></path>' + \
  '<g class="th-head">' + f'<path d="{cl}" fill="#C9D6DE"></path><path d="M150 140 C170 140 178 170 162 190 L120 190 C150 180 156 160 150 140 Z" fill="#9CB4C4" opacity="0.7"></path>' + outline(cl) + \
  '<g class="th-tuft"><path d="M64 140 q10 -10 22 -4 M116 124 q12 -8 22 0" stroke="#F4F7F8" stroke-width="3" fill="none" stroke-linecap="round"></path></g>' + \
  eyes(84, 118, 160, 7, -2) + '<ellipse cx="101" cy="182" rx="9" ry="7" fill="#1E1A14"></ellipse><path d="M70 172 l-14 0 M66 180 l-12 4" stroke="#F4F7F8" stroke-width="2.4" stroke-linecap="round"></path></g></g>'

# Marsh Mist: a pale wisp that fades into a trailing tail
ms = 'M58 110 C52 70 76 46 100 46 C124 46 148 70 142 110 C138 150 132 180 120 206 C112 224 104 236 96 246 C92 230 82 214 70 196 C60 170 62 140 58 110 Z'
G['mist'] = '<ellipse cx="100" cy="252" rx="46" ry="6" fill="#14110C" opacity="0.15"></ellipse><g class="th-body" opacity="0.92">' + \
  '<g class="th-armL"><path d="M66 150 C44 152 26 140 20 122 C30 132 44 136 60 132 Z" fill="#DDE6E0" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round" opacity="0.9"></path></g>' + \
  '<g class="th-armR"><path d="M134 150 C156 152 174 140 180 122 C170 132 156 136 140 132 Z" fill="#DDE6E0" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round" opacity="0.9"></path></g>' + \
  f'<path d="{ms}" fill="#DDE6E0"></path><path d="M124 60 C150 90 140 160 112 220 C126 170 134 110 116 62 Z" fill="#B8C8C0" opacity="0.7"></path>' + \
  '<path d="M70 120 q30 8 60 0 M74 160 q26 8 52 0" stroke="#F4F8F5" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"></path>' + outline(ms, 2.2) + \
  '<g class="th-head"><g class="th-tuft"><path d="M100 46 C96 32 102 22 110 18" stroke="#B8C8C0" stroke-width="3" fill="none" stroke-linecap="round"></path></g>' + \
  eyes(84, 116, 92, 6.5, -2, False) + '<path d="M72 80 Q84 74 94 80 M106 80 Q116 74 128 80" stroke="#1E1A14" stroke-width="2.4" fill="none" stroke-linecap="round"></path>' + \
  '<ellipse cx="100" cy="114" rx="6" ry="7" fill="#1E1A14"></ellipse></g></g>'

# Black Frost: a dark ice golem of angular shards with white frost edges
fr = 'M70 112 L62 170 L74 246 L126 246 L138 170 L130 112 Z'
G['frost'] = shadow(66) + '<g class="th-body">' + \
  '<g class="th-armL"><path d="M68 140 L36 120 L12 128 L30 140 L18 156 L48 152 L70 160 Z" fill="#3E4E66" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M36 120 L12 128 M18 156 L48 152" stroke="#DCEAF4" stroke-width="2" stroke-linecap="round"></path></g>' + \
  '<g class="th-armR"><path d="M132 140 L164 120 L188 128 L170 140 L182 156 L152 152 L130 160 Z" fill="#3E4E66" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M164 120 L188 128 M182 156 L152 152" stroke="#DCEAF4" stroke-width="2" stroke-linecap="round"></path></g>' + \
  f'<path d="{fr}" fill="#46587A"></path><path d="M120 112 L130 170 L118 246 L126 246 L138 170 L130 112 Z" fill="#2E3A50"></path><path d="M100 112 L92 176 L104 246 M80 150 L100 176 L122 146" stroke="#6A80A6" stroke-width="2" fill="none"></path>' + \
  '<path d="M62 170 L70 112 M74 246 L62 170" stroke="#DCEAF4" stroke-width="2.4" stroke-linecap="round"></path>' + outline(fr) + \
  '<g class="th-head"><g class="th-tuft"><path d="M66 70 L58 36 L78 62 L86 24 L98 58 L110 20 L118 58 L134 30 L134 70 Z" fill="#6A80A6" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path><path d="M58 36 L78 62 M86 24 L98 58 M110 20 L118 58 M134 30 L134 70" stroke="#DCEAF4" stroke-width="1.8" stroke-linecap="round"></path></g>' + \
  '<path d="M60 76 L76 60 L124 60 L140 76 L136 112 L118 124 L82 124 L64 112 Z" fill="#3E4E66" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round"></path><path d="M60 76 L76 60 L124 60" stroke="#DCEAF4" stroke-width="2" fill="none"></path>' + \
  eyes(84, 116, 92, 6.5, -2).replace('#F1E7D2', '#CFE6F5') + '<path d="M86 112 L94 108 L100 112 L106 108 L114 112" stroke="#DCEAF4" stroke-width="2.4" fill="none" stroke-linejoin="round"></path></g></g>'

# Grey Mould: a fuzzy grey toadstool with a puffy cap and drifting spores
md = 'M68 126 C62 170 70 220 78 246 L122 246 C130 220 138 170 132 126 Z'
G['mould'] = shadow(66) + '<g class="th-body">' + \
  '<g class="th-armL"><path d="M80 160 C60 164 42 156 30 140 C40 144 52 144 62 140 C56 134 52 126 54 118 C62 132 72 140 84 146 Z" fill="#CFC6B0" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path></g>' + \
  '<g class="th-armR"><path d="M120 160 C140 164 158 156 170 140 C160 144 148 144 138 140 C144 134 148 126 146 118 C138 132 128 140 116 146 Z" fill="#CFC6B0" stroke="#2A2418" stroke-width="2" stroke-linejoin="round"></path></g>' + \
  f'<path d="{md}" fill="#E2DACA"></path><path d="M120 128 C128 170 124 220 116 246 L122 246 C130 220 138 170 132 126 Z" fill="#B8AE98"></path>' + outline(md) + \
  '<g class="th-head"><path d="M30 120 C26 76 60 44 100 44 C140 44 174 76 170 120 C150 132 50 132 30 120 Z" fill="#9A9A92" stroke="#2A2418" stroke-width="2.4" stroke-linejoin="round"></path>' + \
  '<path d="M150 70 C168 90 172 110 166 120 C154 126 140 128 130 128 C150 118 156 96 150 70 Z" fill="#7C7C74" opacity="0.8"></path>' + \
  '<g fill="#C8C8C0"><circle cx="60" cy="80" r="6"></circle><circle cx="96" cy="62" r="8"></circle><circle cx="132" cy="78" r="6"></circle><circle cx="78" cy="102" r="4"></circle><circle cx="120" cy="104" r="5"></circle></g>' + \
  '<g class="th-tuft" fill="#C8C8C0" stroke="#2A2418" stroke-width="1"><circle cx="54" cy="36" r="3"></circle><circle cx="142" cy="30" r="3.5"></circle><circle cx="100" cy="22" r="2.5"></circle><circle cx="170" cy="56" r="2.5"></circle></g>' + \
  eyes(86, 114, 150, 6.5, -2) + grin(172) + '</g></g>'

R = {}
# a plump town pigeon, facing left
R['pigeon'] = '<g class="r-body"><ellipse cx="94" cy="104" rx="56" ry="5" fill="#14110C" opacity="0.25"></ellipse>' + \
  '<path d="M84 100 l-4 6 M98 100 l2 6" stroke="#C46A40" stroke-width="3" stroke-linecap="round"></path>' + \
  '<path d="M150 70 L176 56 L170 74 L178 82 L150 84 Z" fill="#6E7280" stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round"></path>' + \
  '<path d="M40 60 C40 34 58 22 74 30 C90 38 92 54 96 60 C120 54 150 60 156 76 C160 92 140 102 110 102 C76 102 46 96 40 80 Z" fill="#9AA0AE"></path>' + \
  '<path d="M150 72 C156 86 146 98 116 100 C140 92 148 84 150 72 Z" fill="#7C8290" opacity="0.8"></path>' + \
  '<path d="M52 66 C60 80 76 84 92 76 C88 66 80 58 70 56 Z" fill="#7FA392" opacity="0.9"></path><path d="M56 72 C64 82 78 84 90 78" stroke="#B07AA6" stroke-width="3" fill="none" opacity="0.8"></path>' + \
  '<path d="M96 70 C110 62 132 64 142 76 C130 82 112 84 98 80 Z" fill="#7C8290" stroke="#2A2418" stroke-width="1.6" stroke-linejoin="round"></path><path d="M108 74 l14 0 M110 78 l16 0" stroke="#5E6270" stroke-width="2" stroke-linecap="round"></path>' + \
  outline('M40 60 C40 34 58 22 74 30 C90 38 92 54 96 60 C120 54 150 60 156 76 C160 92 140 102 110 102 C76 102 46 96 40 80 Z', 2.2) + \
  '<path d="M40 50 L28 54 L40 58 Z" fill="#E8B04A" stroke="#2A2418" stroke-width="1.4" stroke-linejoin="round"></path><circle cx="44" cy="46" r="2.4" fill="#F1E7D2"></circle>' + \
  '<g class="r-eyes"><circle cx="52" cy="44" r="5" fill="#F1E7D2" stroke="#2A2418" stroke-width="1.6"></circle><circle cx="50" cy="45" r="2.6" fill="#1E1A14"></circle></g>' + \
  '<path class="r-brow" d="M44 36 L58 40" stroke="#1E1A14" stroke-width="2.4" stroke-linecap="round"></path></g>'
# a frost sprite: a spiky little snowflake creature
R['frost'] = '<g class="r-body"><ellipse cx="90" cy="104" rx="40" ry="4.5" fill="#14110C" opacity="0.22"></ellipse>' + \
  '<g stroke="#2A2418" stroke-width="1.8" stroke-linejoin="round">' + \
  ''.join(f'<path d="M90 64 L{90+40*__import__("math").cos(a):.1f} {64+40*__import__("math").sin(a):.1f}" stroke="#DCEAF4" stroke-width="6" stroke-linecap="round"></path>' for a in [i*1.0472 for i in range(6)]) + '</g>' + \
  ''.join(f'<path d="M90 64 L{90+40*__import__("math").cos(a):.1f} {64+40*__import__("math").sin(a):.1f}" stroke="#2A2418" stroke-width="1.4" stroke-linecap="round" opacity="0.5"></path>' for a in [i*1.0472 for i in range(6)]) + \
  '<path d="M64 64 C64 46 76 38 90 38 C104 38 116 46 116 64 C116 82 104 92 90 92 C76 92 64 82 64 64 Z" fill="#A9C3D9" stroke="#2A2418" stroke-width="2.2" filter="url(#FIDX-w)"></path>' + \
  '<path d="M106 48 C116 60 114 80 100 88 C110 76 112 62 106 48 Z" fill="#86A3BE"></path>' + \
  '<g class="r-eyes"><circle cx="80" cy="62" r="5.5" fill="#F1E7D2" stroke="#2A2418" stroke-width="1.6"></circle><circle cx="100" cy="62" r="5.5" fill="#F1E7D2" stroke="#2A2418" stroke-width="1.6"></circle><circle cx="78" cy="63" r="2.8" fill="#1E1A14"></circle><circle cx="98" cy="63" r="2.8" fill="#1E1A14"></circle></g>' + \
  '<path class="r-brow" d="M72 52 L86 56 M108 52 L94 56" stroke="#1E1A14" stroke-width="2.4" stroke-linecap="round"></path><path d="M84 78 L88 75 L92 78 L96 75" stroke="#1E1A14" stroke-width="2" fill="none" stroke-linejoin="round"></path></g>'
