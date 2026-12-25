const P = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', daily: 'M5 5h14v15H5zM5 9h14M9 3v4M15 3v4', vocabulary: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11', flashcards: 'M4 8h12v12H4zM8 8V4h12v12h-4', grammar: 'M4 6h16M4 12h10M4 18h13', business: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  speaking: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4', listening: 'M5 15v-3a7 7 0 0 1 14 0v3M5 14h3v6H5zM16 14h3v6h-3z', reading: 'M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14', writing: 'M5 19l1-4L16 5l3 3L9 18zM14 7l3 3', tests: 'M6 4h12v16H6zM9 9h6M9 13h6M9 17h3', mistakes: 'M12 4 21 19H3zM12 10v4M12 16.5v.5', progress: 'M5 20v-7M12 20V5M19 20v-10', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM9 14.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  more: 'M4 7h16M4 12h16M4 17h16', sound: 'M4 10v4h4l5 4V6l-5 4zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', play: 'M7 5l12 7-12 7z', stop: 'M7 7h10v10H7z', rec: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10z', star: 'M12 4l2.500 5.200 5.700.8-4.100 4 1 5.700L12 17l-5.100 2.700 1-5.700-4.100-4 5.700-.8z', back: 'M15 5l-7 7 7 7'
};
P.mic = P.speaking;
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ic');
  const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[name] || P.more); s.append(p); return s;
}
