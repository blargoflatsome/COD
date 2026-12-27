// The Material components of the spells in the D&D 5.5 System Reference Document 5.2.1 (CC BY 4.0), as things to find.
// How we split and name them is ours. srd-loot.mjs checks them against the spells' own text.

/** Worth something: [name, gold, spells, 'used' if casting uses it up]. */
export const PRICED = [
  ['Diamond (50 GP)', 50, 'Chromatic Orb'],
  ['Diamond (300 GP)', 300, 'Revivify', 'used'],
  ['Diamond (500 GP)', 500, 'Raise Dead', 'used'],
  ['Diamond (1,000 GP)', 1000, 'Clone, Resurrection', 'used'],
  ['Diamond (5,000 GP)', 5000, 'Gate'],
  ['Diamonds (25,000 GP)', 25000, 'True Resurrection', 'used'],
  ['Diamond dust (25 GP)', 25, 'Nondetection', 'used'],
  ['Diamond dust (100 GP)', 100, 'Greater Restoration, Stoneskin', 'used'],
  ['Powdered diamond (200 GP)', 200, 'Glyph of Warding', 'used'],
  ['Powdered diamond (1,000 GP)', 1000, 'Symbol', 'used'],
  ['Ruby dust (50 GP)', 50, 'Continual Flame', 'used'],
  ['Ruby dust (1,000 GP)', 1000, 'Forbiddance'],
  ['Ruby dust (1,500 GP)', 1500, 'Forcecage, Simulacrum', 'used'],
  ['Jade dust (10 GP)', 10, 'Magic Mouth', 'used'],
  ['Jade dust (25 GP)', 25, 'Programmed Illusion'],
  ['Gold dust', 25, 'Arcane Lock', 'used'],
  ['Gem dust', 5000, 'Sequester', 'used'],
  ['Agate', 1000, 'Awaken', 'used'],
  ['Jacinth', 1000, 'Astral Projection', 'used'],
  ['Silver bar', 100, 'Astral Projection', 'used'],
  ['Jewel', 1000, 'Planar Binding', 'used'],
  ['Sapphire', 1000, 'Instant Summons'],
  ['Pearl', 100, 'Identify'],
  ['Powder of a crushed black pearl', 500, 'Circle of Death'],
  ['Black onyx', 150, 'Create Undead'],
  ['Large gem or crystal', 500, 'Magic Jar'],
  ['Incense (10 GP)', 10, 'Find Familiar', 'used'],
  ['Incense (25 GP)', 25, 'Divination', 'used'],
  ['Incense (250 GP)', 250, 'Legend Lore', 'used'],
  ['Incense (1,000 GP)', 1000, 'Hallow', 'used'],
  ['Rare inks', 50, 'Teleportation Circle', 'used'],
  ['Rare oils', 1000, 'Reincarnate', 'used'],
  ['Mushroom powder', 25, 'True Seeing', 'used'],
  ['Salt and powdered silver', 100, 'Magic Circle', 'used'],
  ['Gem-encrusted bowl', 1000, 'Heroes\' Feast', 'used'],
  ['Reliquary', 1000, 'Holy Aura'],
  ['Marked divination sticks, bones or cards', 25, 'Augury'],
  ['Set of divination cards or runes', 100, 'Find the Path'],
  ['Jeweled horn for hearing', 100, 'Clairvoyance'],
  ['Glass eye for seeing', 100, 'Clairvoyance'],
  ['Mirror for scrying', 1000, 'Scrying'],
  ['Statuette of a person (5 GP)', 5, 'Project Image'],
  ['Statuette of a person, gem-encrusted (1,500 GP)', 1500, 'Contingency'],
  ['Statuette of a person (5,000 GP)', 5000, 'Imprisonment'],
  ['Miniature sword', 250, 'Arcane Sword'],
  ['Miniature door', 15, 'Magnificent Mansion'],
  ['Silver rod', 10, 'Guards and Wards'],
  ['Forked, metal rod attuned to a plane', 250, 'Plane Shift'],
  ['Jade circlet', 1500, 'Shapechange'],
  ['Object engraved with a dragon', 500, 'Summon Dragon'],
  ['Platinum ring', 50, 'Warding Bond'],
  ['Ivory strip', 50, 'Legend Lore'],
  ['Sealable vessel, big enough for a body', 2000, 'Clone'],
  ['Chest made from rare materials', 5000, 'Secret Chest'],
  ['Tiny replica of a rare chest', 50, 'Secret Chest'],
]

/** Free ones, by who has them. */
export const FREE = [
  [['people'], {
    'Powdered rhubarb leaf': 'Acid Arrow', 'Strip of white cloth': 'Aid', 'Silver wire': 'Alarm', 'Morsel of food': 'Animal Friendship, Animal Messenger',
    'Mix of vinegar and honey': 'Antipathy/Sympathy', 'Old glove': 'Arcane Hand', 'Small square of silk': 'Arcanist\'s Magic Aura', 'Pentacle': 'Banishment',
    'Handful of bark': 'Barkskin', 'Key ring with no keys': 'Befuddlement', 'Three silver pins': 'Chain Lightning', 'Pinch of colorful sand': 'Color Spray',
    'Stick of incense': 'Commune, Control Weather, Speak with Dead', 'Pinch of soot and salt': 'Comprehend Languages', 'Small crystal cone': 'Cone of Cold',
    'Three nut shells': 'Confusion', 'Mix of water and dust': 'Control Water', 'Mix of water and sand': 'Create or Destroy Water', 'Paintbrush': 'Creation',
    'Bit of phosphorus': 'Dancing Lights, Fire Shield', 'Piece of coal': 'Darkness', 'Dried carrot': 'Darkvision', 'Ball of bat guano and sulfur': 'Delayed Blast Fireball, Fireball',
    'Yew leaf': 'Detect Poison and Disease', 'Pinch of dust': 'Disintegrate', 'Powdered silver and iron': 'Dispel Evil and Good', 'Hot pepper': 'Dragon\'s Breath',
    'Handful of sand': 'Dream, Sleep', 'Fractured rock': 'Earthquake', 'Pinch of powdered iron': 'Enlarge/Reduce', 'Silver whistle': 'Faithful Hound',
    'Drop of alcohol': 'False Life', 'Sumac leaf': 'Flame Blade', 'Pinch of sulfur': 'Flame Strike', 'Ball of wax': 'Flaming Sphere', 'Leather strap': 'Freedom of Movement',
    'Miniature crystal sphere': 'Freezing Sphere', 'Bit of gauze': 'Gaseous Form', 'Glass bead': 'Globe of Invulnerability', 'Sprig of mistletoe': 'Goodberry, Shillelagh',
    'Bit of pork rind': 'Grease', 'Legume seed': 'Gust of Wind', 'Mushroom': 'Hallucinatory Terrain', 'Shaving of licorice root': 'Haste', 'Tart': 'Hideous Laughter',
    'Pinch of confetti': 'Hypnotic Pattern', 'Drop of water': 'Ice Knife', 'Mitten': 'Ice Storm', 'Eyelash in gum arabic': 'Invisibility', 'Dollop of gum arabic': 'True Polymorph',
    'Phosphorescent moss': 'Light', 'Crystal rod': 'Lightning Bolt', 'Forked twig': 'Locate Object', 'Pinch of dirt': 'Longstrider', 'Piece of cured leather': 'Mage Armor',
    'Bit of fleece': 'Major Image, Minor Illusion, Phantasmal Force, Silent Image', 'Moonseed leaf': 'Moonbeam', 'Miniature shovel': 'Move Earth',
    'Ashes from burned mistletoe': 'Pass without Trace', 'Pinch of sesame seeds': 'Passwall', 'Thin sheet of lead': 'Private Sanctum', 'Prayer wheel': 'Regenerate',
    'Glass sphere': 'Resilient Sphere', 'Segment of rope': 'Rope Trick', 'Shard of glass from a mirror': 'Sanctuary', 'Pinch of talc': 'See Invisibility', 'Chip of mica': 'Shatter',
    'Prayer scroll': 'Shield of Faith, Spirit Guardians', 'Rose petals': 'Sleep', 'Miniature umbrella': 'Sleet Storm', 'Drop of molasses': 'Slow', 'Drop of bitumen': 'Spider Climb',
    'Handful of thorns': 'Spike Growth, Wall of Thorns', 'Rotten egg': 'Stinking Cloud', 'Soft clay': 'Stone Shape', 'Drop of honey': 'Suggestion', 'Piece of sunstone': 'Sunburst',
    'Crystal bead': 'Tiny Hut', 'Miniature ziggurat': 'Tongues', 'Bit of string and of wood': 'Unseen Servant', 'Piece of charcoal': 'Wall of Fire', 'Shard of glass': 'Wall of Force',
    'Piece of quartz': 'Wall of Ice', 'Cube of granite': 'Wall of Stone', 'Short reed': 'Water Breathing', 'Piece of cork': 'Water Walk', 'Fan': 'Wind Wall',
  }],
  [['people', 'construct'], {
    'Iron filings': 'Antimagic Field, Reverse Gravity', 'Lodestone': 'Disintegrate, Mending, Reverse Gravity', 'Drop of mercury': 'Floating Disk, True Polymorph',
    'Piece of iron': 'Heat Metal', 'Straight piece of iron': 'Hold Monster, Hold Person', 'Metal spring': 'Levitate', 'Copper wire': 'Message, Sending',
  }],
  [['people', 'beast'], {
    'Bit of bat fur': 'Arcane Eye, Darkness', 'Eggshell': 'Arcane Hand', 'Bit of fur': 'Enhance Ability, Lightning Bolt', 'White feather': 'Fear',
    'Feather': 'Enhance Ability, Fly, Hideous Laughter, Wind Wall', 'Piece of down': 'Feather Fall', 'Firefly': 'Fire Shield, Light', 'Hummingbird feather': 'Foresight',
    'Petrified eye of a newt': 'Hex', 'Locust': 'Insect Plague', 'Grasshopper\'s hind leg': 'Jump', 'Fur from a bloodhound': 'Locate Animals or Plants, Locate Creature',
    'Snake\'s tongue': 'Mass Suggestion', 'Caterpillar cocoon': 'Polymorph', 'Spider': 'Spider Climb', 'Two eggs': 'Telepathic Bond', 'Bit of spiderweb': 'Web',
  }],
  [['people', 'monster'], { 'Tentacle': 'Black Tentacles', 'Cockatrice feather': 'Flesh to Stone' }],
  [['people', 'beast', 'monster'], { 'Drop of blood': 'Animate Dead, Bane', 'Piece of flesh': 'Animate Dead', 'Drop of bile': 'Vitriolic Sphere' }],
  [['people', 'undead', 'monster'], { 'Pinch of bone dust': 'Animate Dead' }],
]

/** Equipment on the SRD's own list that a spell needs. Names have no commas. */
export const EQUIPMENT = {
  'Bell': 'Alarm', 'Holy Symbol Amulet': 'Bless', 'Holy Symbol Emblem': 'Bless', 'Holy Symbol Reliquary': 'Bless', 'Holy Water': 'Protection from Evil and Good',
  'Ink': 'Illusory Script', 'Candle': 'Wind Walk', 'Magnifying Glass': 'Sunbeam',
}
/** Those a spell uses up. */
export const EQUIPMENT_USED = ['Holy Water', 'Ink']

/** Coins or your own weapon, so nothing to find. */
export const NOT_LOOT = ['Detect Thoughts', 'Gentle Repose', 'True Strike']
