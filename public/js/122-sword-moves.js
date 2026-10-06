  // ================= Sword (and spear and club) grip and attacks (flag swords2) =================
  // From the "Actual Frog + Sword" studies: a sword is held in a closed fist, blade forward and its
  // flat side out (grip), and its attacks are three full-body moves that follow the combo (RULES.COMBAT.COMBO):
  // a diagonal slash, a backhand sweep, then an overhead power strike as the third, harder hit (heavy attacks
  // use the power strike too). Each move is five beats (settle, wind-up, strike, follow-through, recover)
  // posed on a plain object P, which 120-castaways.js lays onto the frog (body, arms, head, legs) every frame.
  (() => {
  const ease = x => x * x * (3 - 2 * x);
  const REST = { armX: -.12, armY: -.18, armZ: .18, leftZ: -.18 };
  const rest = () => ({ y: 0, bx: 0, bz: 0, rx: 0, ry: 0, rz: 0, ax: REST.armX, ay: REST.armY, az: REST.armZ, lx: 0, lz: REST.leftZ, hx: 0, hy: 0, legs: [{ x: 0, z: 0 }, { x: 0, z: 0 }] });
  function fullBodyAttack(P, p) {
   // Five beats: settle -> wind-up -> explosive diagonal slash -> follow-through -> recover.
   let q;
   if(p<.16){q=ease(p/.16);P.y=-.055*q;P.rx=.10*q;P.ry=-.22*q;P.rz=-.035*q;(P.ax=-.38,P.ay=-.38,P.az=.32);P.lz=-.08;}
   else if(p<.36){q=ease((p-.16)/.20);P.y=-.055-.035*q;P.rx=.10+.06*q;P.ry=-.22-.48*q;P.rz=-.035-.06*q;P.ax=-.38-1.18*q;P.ay=-.38-.62*q;P.az=.32+.18*q;{P.lx=.18*q;P.lz=-.08-.22*q}P.hy=.16*q;}
   else if(p<.57){q=ease((p-.36)/.21);P.y=-.09+.12*q;P.bz=.09*q;P.bx=.035*q;P.rx=.16-.25*q;P.ry=-.70+1.48*q;P.rz=-.095+.18*q;P.ax=-1.56+1.30*q;P.ay=-1.0+1.72*q;P.az=.50-.72*q;{P.lx=.18-.34*q;P.lz=-.30+.34*q}P.hy=.16-.30*q;for(let i=0;i<2;i++){P.legs[i].x=(i?-.20:.16)*q;P.legs[i].z=(i?.08:-.08)*q}}
   else if(p<.76){q=ease((p-.57)/.19);P.y=.03-.02*q;P.bz=.09-.025*q;P.bx=.035;P.rx=-.09+.05*q;P.ry=.78-.18*q;P.rz=.085-.03*q;P.ax=-.26+.18*q;P.ay=.72+.10*q;P.az=-.22-.12*q;P.lz=.04-.04*q;P.hy=-.14+.06*q;}
   else {q=ease((p-.76)/.24);P.y=.01*(1-q);P.bx=.035*(1-q);P.bz=.065*(1-q);P.rx=-.04*(1-q);P.ry=.60*(1-q);P.rz=.055*(1-q);P.ax=-.08+(REST.armX+.08)*q;P.ay=.82+(REST.armY-.82)*q;P.az=-.34+(REST.armZ+.34)*q;P.lz=REST.leftZ+.18*(1-q);P.hy=-.08*(1-q);for(const l of P.legs){l.x*=1-q;l.z*=1-q}}
  }
  function fullBodyAttack2(P, p) {
   // Backhand: dip left, coil right shoulder, sweep back across the body, recover.
   let q;
   if(p<.18){q=ease(p/.18);P.y=-.045*q;P.rx=.07*q;P.ry=.30*q;P.rz=.05*q;(P.ax=-.55,P.ay=.28,P.az=-.18);P.lz=-.25*q;P.hy=-.12*q;}
   else if(p<.38){q=ease((p-.18)/.20);P.y=-.045-.035*q;P.bx=-.025*q;P.rx=.07+.07*q;P.ry=.30+.42*q;P.rz=.05+.055*q;P.ax=-.55-.78*q;P.ay=.28+.62*q;P.az=-.18-.22*q;{P.lx=-.12*q;P.lz=-.25-.12*q}P.hy=-.12-.10*q;}
   else if(p<.60){q=ease((p-.38)/.22);P.y=-.08+.11*q;P.bx=-.025+.055*q;P.bz=.10*q;P.rx=.14-.22*q;P.ry=.72-1.42*q;P.rz=.105-.18*q;P.ax=-1.33+1.18*q;P.ay=.90-1.68*q;P.az=-.40+.62*q;{P.lx=-.12+.25*q;P.lz=-.37+.34*q}P.hy=-.22+.32*q;for(let i=0;i<2;i++){P.legs[i].x=(i?.18:-.22)*q;P.legs[i].z=(i?-.07:.08)*q}}
   else if(p<.78){q=ease((p-.60)/.18);P.y=.03-.02*q;P.bx=.03;P.bz=.10-.035*q;P.rx=-.08+.04*q;P.ry=-.70+.16*q;P.rz=-.075+.025*q;P.ax=-.15+.10*q;P.ay=-.78-.08*q;P.az=.22+.10*q;P.lz=-.03+.03*q;P.hy=.10-.05*q;}
   else {q=ease((p-.78)/.22);P.y=.01*(1-q);P.bx=.03*(1-q);P.bz=.065*(1-q);P.rx=-.04*(1-q);P.ry=-.54*(1-q);P.rz=-.05*(1-q);P.ax=-.05+(REST.armX+.05)*q;P.ay=-.86+(REST.armY+.86)*q;P.az=.32+(REST.armZ-.32)*q;P.lz=REST.leftZ-.16*(1-q);P.hy=.05*(1-q);for(const l of P.legs){l.x*=1-q;l.z*=1-q}}
  }
  function fullBodyAttack3(P, p) {
   // Distinct overhead power strike: deep load -> sword high -> vertical front chop -> low follow-through -> recover.
   let q;
   if(p<.18){
     q=ease(p/.18);
     P.y=-.09*q;
     P.bz=-.025*q;
     P.rx=.18*q;
     P.ry=-.05*q;
     P.rz=0;
     P.ax=REST.armX+(-1.15-REST.armX)*q;
     P.ay=REST.armY+(-.12-REST.armY)*q;
     P.az=REST.armZ+(.48-REST.armZ)*q;
     {P.lx=.18*q;P.lz=REST.leftZ-.18*q}
     P.hx=-.08*q;
     for(let i=0;i<2;i++)P.legs[i].x=(i?-.08:.08)*q;
   }
   else if(p<.38){
     q=ease((p-.18)/.20);
     P.y=-.09-.035*q;
     P.bz=-.025-.025*q;
     P.rx=.18+.10*q;
     P.ry=-.05-.08*q;
     P.ax=-1.15-1.48*q;
     P.ay=-.12-.04*q;
     P.az=.48+.18*q;
     {P.lx=.18+.18*q;P.lz=REST.leftZ-.18-.10*q}
     P.hx=-.08-.06*q;
   }
   else if(p<.57){
     q=ease((p-.38)/.19);
     // Explosive straight-down chop with a forward body drive.
     P.y=-.125+.15*q;
     P.bz=-.05+.19*q;
     P.bx=.01*q;
     P.rx=.28-.42*q;
     P.ry=-.13+.20*q;
     P.ax=-2.63+2.55*q;
     P.ay=-.16+.12*q;
     P.az=.66-.72*q;
     {P.lx=.36-.48*q;P.lz=REST.leftZ-.28+.34*q}
     P.hx=-.14+.20*q;
     for(let i=0;i<2;i++){P.legs[i].x=(i?-.30:.26)*q;P.legs[i].z=(i?.05:-.05)*q}
   }
   else if(p<.76){
     q=ease((p-.57)/.19);
     // Hold a clearly low, forward follow-through.
     P.y=.025-.015*q;
     P.bz=.14-.025*q;
     P.bx=.01;
     P.rx=-.14+.05*q;
     P.ry=.07-.03*q;
     P.ax=-.08+.22*q;
     P.ay=-.04;
     P.az=-.06-.10*q;
     {P.lx=-.12+.08*q;P.lz=REST.leftZ+.06-.03*q}
     P.hx=.06-.03*q;
   }
   else {
     q=ease((p-.76)/.24);
     P.y=.01*(1-q);
     P.bz=.115*(1-q);
     P.bx=.01*(1-q);
     P.rx=-.09*(1-q);
     P.ry=.04*(1-q);
     P.ax=.14+(REST.armX-.14)*q;
     P.ay=-.04+(REST.armY+.04)*q;
     P.az=-.16+(REST.armZ+.16)*q;
     {P.lx=-.04*(1-q);P.lz=REST.leftZ+.03*(1-q)}
     P.hx=.03*(1-q);
     for(const l of P.legs){l.x*=1-q;l.z*=1-q}
   }
  }
  const MOVES = [fullBodyAttack, fullBodyAttack2, fullBodyAttack3];
  const GRIPPED_TOOLS = new Set(['axe', 'pickaxe', 'ironpick', 'bronze_pick', 'bronze_axe']);
  UI.swords = {
    // swords, the spear and the club are all held and swung this way (for the spear and club the
    // moves are just variety: only a sword's third quick hit is harder, on the server)
    on: key => !!key && (key.startsWith('sword_') || key === 'spear' || key === 'club') && WG.feature('swords2'),
    // held like a sword (the closed fist, pointing forward), whether or not it swings like one:
    // also the axes and pickaxes, which keep their own chop and strike
    held: key => UI.swords.on(key) || (!!key && GRIPPED_TOOLS.has(key) && WG.feature('swords2')),
    REST, rest,
    pose(P, n, p) { MOVES[n](P, Math.max(0, Math.min(1, p))); },
    // the grip: the fist closed round the hilt, the blade forward, its flat side out
    // (a pickaxe isn't spun: its points stay up and down, the plane its strike comes down in; an
    // axe turns its blade down the same way, so it's held and swung just like the pickaxe)
    grip: { pos: [-.015, -.405, .01], rot: [-Math.PI / 2, 0, 0], spin: Math.PI / 2, spinFor: key => key === 'pickaxe' || key === 'ironpick' || key === 'bronze_pick' ? 0 : key === 'axe' || key === 'bronze_axe' ? -Math.PI / 2 : Math.PI / 2, fingers: [[-.032, .018, -.35], [0, .028, 0], [.032, .018, .35]] },
  };
  })();
