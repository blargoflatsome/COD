---
# The quick reference replaces the table of contents
toc: false
---

The following are rule clarifications, homebrew, and often looked up combat options.
Homebrew mechanics are labeled with **(HB)**

## Initiative Variant
1) Each player and NPC rolls Initiative per usual.
2) This determines Ally Actions vs Enemy Actions.
3) Any player/Ally may act during an Ally Action, but none may act more than once during a round. (unless a special ability allows it.)
4) Any Enemy may act during an Enemy Action, but none may act more than once during a round. (unless a special ability allows it.)

::rule-finder
::

[Arena Fights (Mini Game) (HB)](#arena-fights-mini-game-hb)

## Attack Action Options

Each option below counts as **one attack** when you can make multiple attacks.  

::div{.rule-cards}
:::rule-card{#attack-with-a-flourish-hb name="Attack with a Flourish" cost="attack" hb roll="Skill check (DC 10+)" result="Advantage on next attack vs same target"}
Gain Advantage on next attack vs same target.

- **Success:** Advantage  
- **Fail:** No benefit 
- **Critical Success**: roll Intimidation to frighten foes within 10 ft.
- **Fumble:** Disadvantage on next attack 
:::

:::rule-card{#taunt-hb name="Taunt" cost="attack" hb roll="Intimidation vs Passive Insight" result="Target must attack you on its next turn"}
**Success:** Target must attack you on its next turn.
:::

:::rule-card{#shove-trip name="Shove / Trip" cost="attack" roll="Strength or Dexterity saving throw" dc="8 + Str Mod + Proficiency Bonus" result="Push 5 feet away or Prone"}
The target, that is no more than one size larger than you, must succeed on a Strength or Dexterity saving throw (it chooses which).

Push a target 5 feet away or cause it to have the Prone condition. 
:::

:::rule-card{#swap-places-hb name="Swap Places" cost="attack" hb dc="8 + Str Mod + Proficiency Bonus" result="Swap positions with a creature within 5 ft"}
Swap positions with a creature within 5 ft.  
No Opportunity Attacks triggered.

Creature may choose not to resist.
:::

:::rule-card{#grapple name="Grapple" cost="attack" roll="Make an Unarmed Strike to initiate" result="Target gains the Grappled condition"}
- Target must be no more than 1 size larger.  
- Target gains the **Grappled** condition.

#### Grappled Condition
- Speed = 0  
- Grappled creature has **Disadvantage** attacking anyone other than grappler  
- Forced Movement
  - Grappler drags target when they move. Target does not trigger Attacks of Opportunity when dragged.
  - Grappler moves at Half Speed (unless target is Tiny or smaller)

#### Ending a Grapple
Escape DC: `8 + Str mod + Prof bonus`
- Grappled creature uses action to make Athletics/Acrobatics vs escape DC.  
- Ends if grappler is Incapacitated, too far away, or releases the target.
:::

:::rule-card{#two-handed-grapple-hb name="Two-Handed Grapple" cost="attack" hb roll="Win two grapple checks in a row vs the same target" result="Target becomes Restrained"}
- Target becomes **Restrained**  
- Cannot cast **Somatic** spells  
- Grappler may only make unarmed strikes. (Headbutt/Kick)
:::

:::rule-card{#manacles name="Manacles" cost="attack" roll="Disadvantage on grapple checks" result="Apply manacles during grapple"}
Applying manacles during grapple = **Disadvantage** on grapple checks.

**Escape Options:**  
- **Break:** DC 20 Strength  
- **Pick:** DC 15 Dex (Thieves’ Tools)  
- **Destroy:** 15 HP
:::
::

## Full Actions
These options take your full Action and can be used instead of Attack Actions.

::div{.rule-cards}
:::rule-card{#dodge name="Dodge" cost="action" result="Attack rolls against you have Disadvantage"}
If you take the Dodge action, you gain the following benefits: until the start of your next turn, any attack roll made against you has Disadvantage if you can see the attacker, and you make Dexterity saving throws with Advantage.

You lose these benefits if you have the Incapacitated condition or if your Speed is 0.
:::

:::rule-card{#disarm-hb name="Disarm" cost="action" hb roll="Make an Attack Roll to initiate" result="Target drops one item of your choice"}
You may use an Action to disarm your target. You must first succeed on an Attack Roll causing your target to make a Strength or Dexterity Save.

`Save DC: 8 + Str Mod + Proficiency Bonus`

Success does not deal damage but instead causes the target to drop one item of your choice.

- Target gains Advantage on Save if they are holding the item with 2+ hands, or if they are a Larger size category than you.
- Target gains Disadvantage if a Smaller size category than you.

> Note: Battle Masters gain Disarm as a Maneuver and those rules are unchanged.
:::

:::rule-card{#help name="Help" cost="action" result="Give an ally Advantage"}
#### Assist a Check
Give an ally **Advantage** on the next roll using a skill/tool you're proficient in.

#### Assist an Attack
Distract an enemy within 5 ft.  
Next attack by an ally vs that enemy has **Advantage**.
:::
::

## Misc Combat Rules

::div{.rule-cards}
:::rule-card{#cover name="Cover" cost="misc" result="+2 or +5 AC & Dex saves, or cannot be targeted"}
- **Half:** +2 AC & Dex saves  
- **Three-Quarters:** +5 AC & Dex saves  
- **Total:** Cannot be targeted

Only the highest cover applies.

#### Hitting Cover (HB)
If you miss only because of cover, the cover is hit instead.
:::

:::rule-card{#subdue-cr-3-or-lower-hb name="Subdue (CR 3 or lower)" cost="misc" hb result="Knock a creature unconscious"}
Attempt to knock a creature unconscious.  
Undead/Constructs immune.

#### Choke Out
Two-hand grapple → At start of target’s turn:  
**Con Save DC = 10 + your Str mod**  
- Fail: Unconscious (1d4 rounds or until damaged/healed)

#### Punch Out
Deal bludgeoning damage →  
**Con Save DC = bludgeoning damage dealt**  
- Multiple hits = **Disadvantage** on subsequent saves  
- Fail: Unconscious

#### Coup de Grâce
**Stealth vs Passive Perception** vs an unconscious/sleeping target.

- Success: Target reduced to 0 HP  
- Fail: Target wakes; roll initiative
:::

:::rule-card{#critical-hit-hb name="Critical Hit" cost="misc" hb result="Max damage + damage dice + modifiers"}
1) Determine the max amount of damage your Damage Dice can do. (Ignore modifiers)
2) Roll your damage dice then add that to the max. 
3) Now, add any relevant modifiers.
:::

:::rule-card{#climb-onto-a-larger-creature-hb name="Climb Onto A Larger Creature" cost="misc" hb roll="Athletics or Acrobatics vs Target's Acrobatics" result="Advantage on attack rolls against it"}
Creature must be Two Or More Size Categories Larger

**Success** Move onto the target's space. You move with the target and have **Advantage** on attack rolls against it. 

Movement on the target is treated as difficult terrain.

**Bucking a Rider**

`Str or Dex Save vs 8 + Str or Dex Mod + Proficiency Bonus`

The target may take an Action on their turn to remove the rider. 
:::

:::rule-card{#flanking-hb name="Flanking" cost="misc" hb result="+2 bonus to attack rolls"}
`+2 bonus` to attack rolls while flanking.
:::

:::rule-card{#two-weapon-fighting name="Two-Weapon Fighting" cost="misc" result="One extra attack as a Bonus Action"}
When you take the Attack action on your turn and attack with a **Light weapon**, you can make one extra attack as a **Bonus Action** later on the same turn.

That extra attack must be made with a **different Light weapon**, and you don't add your ability modifier to the extra attack's damage unless that modifier is negative. 

> For example, you can attack with a Shortsword in one hand and a Dagger in the other using the Attack action and a Bonus Action, but you don't add your Strength or Dexterity modifier to the damage roll of the Bonus Action unless that modifier is negative.
:::

:::rule-card{#improvised-weapons name="Improvised Weapons" cost="misc" result="1d4 damage, range 20/60 ft"}
- No proficiency bonus  
- **Damage:** 1d4  
- **Range:** 20/60 ft  
- DM may treat object as a similar weapon
- Some Feats may modify these rules.
:::
::

## Arena Fights (Mini Game) (HB)
### Favor Of The Crowd
Only one fighter can have the Favor of the Crowd at a time. When Favor is earned it may be spent as described below but the crowds are fickle. Anytime a fighter does something to earn Favor they take it from whomever currently has it.

**Spend Favor**
- Stabilize
  - When you would drop to 0 hit points or fewer, you can spend the favor of the crowd to fight on. You drop to 1 hit point and remain on your feet.
- Critical Bonus Attack
  - When you score a critical hit against a foe, if you already had the Favor of the Crowd, you can spend it to immediately make a single melee weapon attack against a foe (the same one you hit or another one) as a Bonus Action.
- Gain Advantage
  - On your turn, you can spend the favor of the crowd to gain advantage on a single melee weapon attack.
- Excite the Crowd
  - You may use the Favor of the Crowd to change the Attitude of the Crowd from Indifferent to Hostile or Hostile to Friendly.

### Sway The Crowd
Party members not involved in the Combat may attempt to sway the Attitude of the Crowd in your favor by making a Charisma (Performance) check against a DC set by the crowd's current attitude toward you. They roll with Advantage if you have the Favor of the Crowd currently.

- DC 20 to go from Indifferent to Friendly
- DC 15 to go from Indifferent to Hostile
- DC 10 to go from Hostile to Friendly
  
### Gaining Favor
- Scoring a Critical Hit on an opponent 
- Dropping a foe to 0 hit points with an attack.
- Performance. Spend 1 Action to make a Charisma (Performance) check against a DC set by the crowd's attitude toward you.
  - DC 10 for Friendly: You are the people's champion.
  - DC 15 for Hostile: You are the heel and the people love to hate you.
  - DC 20 for Indifferent: You have bored the crowd and they do not care if you win or lose.

### Losing Favor
- Opponent Claims Favor.
- You Fumble. (The Attitude of the Crowd also changes to Indifferent.)
- You (or a party member rolling on your behalf) fails a Charisma (Performance) check.