// Master Kong (孔子, Confucius) — the teacher. Pose ids are referenced by every lesson step.
// The 3D model is assets/models/confucius.glb; each pose maps to one of its animation clips (see `clip`),
// and assets/portraits/confucius-<pose>.webp is a still rendered from that clip for the speech bubble.

export const TEACHER = {
  id: 'confucius',
  name: 'Master Kong',
  fullName: 'Confucius',
  zh: '孔子',
  jyutping: 'hung2 zi2',
  pinyin: 'kǒng zǐ',
  model: 'confucius',
  bio: 'Kong Qiu (551–479 BCE), known in the West as Confucius, was China\'s most famous teacher. ' +
    'Mahjong is about two thousand years younger than he is, so in this app he has studied it the way he ' +
    'studied everything: patiently, and with great pleasure in explaining it twice.',
  defaultPose: 'smile',
  poses: {
    smile: { label: 'Friendly smile', clip: 'Idle' },
    explain: { label: 'Explaining', clip: 'Talk_with_Hands_Open' },
    point: { label: 'Pointing', clip: 'Talk_with_Right_Hand_Open' },
    proud: { label: 'Proud of you', clip: 'Cheer_with_One_Hand_Up' },
    thinking: { label: 'Thinking / gentle "not quite"', clip: 'Talk_with_Hands_Open' },
    surprised: { label: 'Pleasantly surprised', clip: 'Hit_Reaction' },
    laugh: { label: 'Laughing', clip: 'Cheer_with_One_Hand_Up' },
    wink: { label: 'Sharing a secret tip', clip: 'Talk_with_Right_Hand_Open' },
    tea: { label: 'Storytime (a bow)', clip: 'Formal_Bow' },
    cheer: { label: 'Celebrating', clip: 'Cheer_with_One_Hand_Up' },
  },
};

export const POSES = Object.keys(TEACHER.poses);
