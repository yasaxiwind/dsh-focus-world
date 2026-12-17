/**
 * Focus World · English content overrides.
 *
 * P1 content map keyed by stable ids. The Chinese source lives in rules.js and
 * discoveries.js; the English display copy lives here. Names stay short for
 * chips and buttons, and spelling follows American English. The Client falls
 * back to the Chinese source only when a string is missing or empty. No markup
 * or executable code belongs in these strings.
 */
export const EN_CONTENT = {
  crops: {
    sprout: { name: 'Morning Sprout', blurb: 'Needs 10 growth minutes to sprout; crisp and sweet.' },
    gold: { name: 'Golden Ear', blurb: 'An ear of wheat that needs 25 growth minutes to ripen.' },
    star: { name: 'Star-Blue Flower', blurb: 'A star-blue flower that needs 50 growth minutes to bloom.' },
    radish: { name: 'Dew Radish', blurb: 'A dew radish that needs 20 growth minutes to show its white shoulders; crisp with a trace of sweetness.' },
    berry: { name: 'Wild Berry', blurb: 'Wild berries that need 35 growth minutes to turn red; a little tart, a little sweet.' },
    glowgrass: { name: 'Glowgrass', blurb: 'Glowgrass that needs 80 growth minutes before it will glow at night.' },
  },
  destinations: {
    'near-forest': { name: 'Edgewood Trail', blurb: 'Ferns, acorns, and an old signpost; small, quiet discoveries.' },
    'windbell-valley': { name: 'Windbell Valley', blurb: 'When the wind passes through the valley, it leaves a faint, broken chiming in its wake.' },
    'firefly-marsh': { name: 'Firefly Marsh', blurb: 'Little lamps drift on the water; the marsh is brighter at night than by day.' },
  },
  upgrades: {
    'plot-5': { name: 'Plot 5 Expansion', desc: 'The island gains one more plot of soil to tend.' },
    'plot-6': { name: 'Plot 6 Expansion', desc: 'Another patch of ground to break, so every focus session brings in a little more harvest.' },
    'plot-7': { name: 'Plot 7 Expansion', desc: 'One more soft bed of new soil, to grow into whatever you like.' },
    'plot-8': { name: 'Plot 8 Expansion', desc: 'One more plot means room for one more crop you like.' },
    'plot-9': { name: 'Plot 9 Expansion', desc: 'Newly turned soil, still a little damp, ready for a first handful of seeds.' },
    'plot-10': { name: 'Plot 10 Expansion', desc: 'With more plots, you can rotate crops and let the soil rest.' },
    'plot-11': { name: 'Plot 11 Expansion', desc: 'Another open plot, kept for a seed you have long wanted to try.' },
    'plot-12': { name: 'Plot 12 Expansion', desc: 'No need to plant every plot; leaving one empty is fine too.' },
    'plot-13': { name: 'Plot 13 Expansion', desc: 'The island has a little more room now; the pace is still yours.' },
    'plot-14': { name: 'Plot 14 Expansion', desc: 'The morning dew will remember this one and water it now and then.' },
    'plot-15': { name: 'Plot 15 Expansion', desc: 'Another soft bed of new soil, waiting to be tended.' },
    'plot-16': { name: 'Plot 16 Expansion', desc: 'The last open plot is ready. From here on, plant at your own pace.' },
    'star': { name: 'Star-Blue Seeds', desc: 'Unlocks the star-blue flower, which needs 50 growth minutes.' },
    radish: { name: 'Dew Radish Seeds', desc: 'Unlocks dew radish, which needs 20 growth minutes.' },
    berry: { name: 'Wild Berry Seeds', desc: 'Unlocks wild berries, which need 35 growth minutes.' },
    glowgrass: { name: 'Glowgrass Seeds', desc: 'The faint glow the traveler carried back from the creek bank in Windbell Valley has taken root on the island. Unlocks glowgrass, which needs 80 growth minutes.' },
    'windbell-valley': { name: 'Windbell Valley Route', desc: 'With 4 unique discoveries gathered, the traveler can set out for Windbell Valley.' },
    'firefly-marsh': { name: 'Firefly Marsh Route', desc: 'With 12 unique discoveries gathered, the traveler can set out for Firefly Marsh.' },
    'deco-lantern': { name: 'Warm Lantern', desc: 'Adds a warm little lantern by the door of the wooden cabin.' },
    'deco-birdhouse': { name: 'Treetop Birdhouse', desc: 'Sets a little birdhouse high in the treetop, waiting for the wind to bring guests.' },
    'deco-swing': { name: 'Tree Swing', desc: 'Hangs a swing in the shade of the tree; it rocks gently even when it is empty.' },
    'deco-mailbox': { name: 'Pathside Mailbox', desc: 'Sets a little mailbox where the paths meet, full of postcards that were never sent.' },
  },
  discoveries: {
    'near-forest-01': {
      title: 'The Curled Fern',
      text: 'A fern shoot by the path was still curled tight, like an unopened letter. The traveler crouched and watched for a long while; the wind passed over the backs of the fronds, and tiny spores sifted down around their shoes and slowly rolled into the moss.',
    },
    'near-forest-02': {
      title: 'The Empty Acorn Shell',
      text: 'A squirrel had nibbled an acorn hollow, half a ring of tooth marks still inside, like a little cup set down after someone had finished their tea. The traveler slipped it into a pocket; it rustled with every step, as if they were carrying a small piece of autumn.',
    },
    'near-forest-03': {
      title: 'Mushroom Caps After Rain',
      text: 'After the rain stopped, a row of little mushrooms pushed up beside a rotting log, their caps gray-brown and beads of water still hanging from the rims. The traveler only crouched and looked, not having the heart to touch them, afraid of disturbing the way they held their umbrellas. A few steps on, they looked back once.',
    },
    'near-forest-04': {
      title: 'The Little Moss Island',
      text: 'A stone in the middle of the stream was thick with moss, a little green island in miniature. The traveler counted three ferns no bigger than a thumbnail growing on it; when the wind passed, the whole island nodded gently.',
    },
    'near-forest-05': {
      title: 'The Crooked Signpost',
      text: 'At the fork in the path stood an old wooden sign, its painted lettering washed by rain until only half the character for "forest" remained. The traveler brushed aside a trailing vine; the sign swayed once and then pointed steadily into the depths of the woods.',
    },
    'near-forest-06': {
      title: 'Tracks by the Stream',
      text: 'When the stream drew back, it left a trail of small three-toed prints in the muddy bank, their toes pointing upstream. The traveler followed them a dozen or so steps, and then the prints simply vanished, as if someone had quietly gathered them up.',
    },
    'near-forest-07': {
      title: 'Marks in the Bark',
      text: 'A few shallow marks were carved into the bark of the old oak, stretched out of shape by the growing rings until a crescent moon and two names could just be made out. The traveler did not try to guess whose they were, and only pressed a palm to the trunk; the bark was cool, as if it still remembered that autumn.',
    },
    'near-forest-08': {
      title: 'A Glimmer in the Creek Bend',
      text: 'At dusk, a few flecks of light floated in the bend of the creek, brightening and fading with each ripple. The traveler first took them for fireflies and reached in to scoop them up, but the light broke into finer stardust between their fingers, leaving only a palmful of cold water.',
    },
    'windbell-valley-01': {
      title: 'Wind Chime Under the Eaves',
      text: 'Under the eaves of the first house at the mouth of the valley hung a wind chime, its clapper made from a pebble picked by the stream. As the traveler passed, it rang once, not sharply but low and muffled, like the distant hills yawning.',
    },
    'windbell-valley-02': {
      title: 'Blue Vines on the Wall',
      text: 'Blue vines trailed down the stone wall, their leaves so thin the light came through, and only up close was there a faint scent of mint. The traveler picked one small leaf and pressed it into a notebook; the blue settled quietly onto the page.',
    },
    'windbell-valley-03': {
      title: 'The Old Windmill',
      text: 'The old windmill halfway up the slope had long stopped grinding flour, yet it still turned slowly whenever the wind came: one circle, a pause, another circle. The traveler stood below and counted for a long while; the windmill was in no hurry, and neither was the wind.',
    },
    'windbell-valley-04': {
      title: 'Echo in the Valley',
      text: 'The traveler called out softly in the valley. The echo returned two breaths later, a little quieter than the original, as if the valley held the words in its mouth, reluctant to give them back right away.',
    },
    'windbell-valley-05': {
      title: 'Paper Pinwheel',
      text: 'A paper pinwheel was stuck at the edge of the field, its paper edges bleached pale by the sun, though it still turned briskly. The traveler crouched to watch its shadow turn on the ground and thought that was a pinwheel too.',
    },
    'windbell-valley-06': {
      title: 'Cloud Shadows on the Slope',
      text: 'Broad cloud shadows slid slowly across the grassy slope, darkening the color as they went and then letting it brighten again. The traveler sat on the hilltop waiting for a cloud to cover them too; when the coolness settled, the tips of the grass all bent in a bow.',
    },
    'windbell-valley-07': {
      title: 'Luminous Seeds',
      text: 'A few seeds that glowed lay scattered on the creek bank, their light so faint it could only be seen by cupping a hand around them. The traveler left them where they were, remembering only that their pocket held a trace of that glow that night.',
    },
    'windbell-valley-08': {
      title: 'The End of the Stone Steps',
      text: 'The stone steps to the top of the valley numbered nine hundred, the last few lost in mist. At the end the traveler found only a small bronze bell; when the wind passed, the whole valley rang once along with it.',
    },
    'firefly-marsh-01': {
      title: 'The Lantern River',
      text: 'As the sky was just turning dark, a broken ribbon of light appeared across the water, flowing from the roots of the reeds toward an unseen distance. The traveler reached out to scoop it up; only cool water touched their fingertips, while the light swam away between their fingers.',
    },
    'firefly-marsh-02': {
      title: 'The Reed Maze',
      text: 'The reeds stood taller than a person, rustling and making way for one another whenever the wind passed. After walking for a while, the traveler noticed that whenever they thought themselves lost, a small patch of open water appeared ahead, like a mark someone had left for them in advance.',
    },
    'firefly-marsh-03': {
      title: 'The Frog Chorus',
      text: 'One by one the frogs along the bank began to call, first one voice, then two, until the whole marsh joined in. The traveler stopped short, and the chorus held for a beat before going on louder than before, as if scolding them for being so late.',
    },
    'firefly-marsh-04': {
      title: 'The Driftwood Bridge',
      text: 'An old piece of driftwood lay across the channel, with three small planks, worn round, nailed to it. The traveler stepped across; the planks sank gently underfoot and slowly floated back up, as if the water were breathing out.',
    },
    'firefly-marsh-05': {
      title: 'Moon on the Water',
      text: 'A moon floated on the water, cut into several pieces by the water weeds. The traveler parted the duckweed to look; the moon wobbled and pieced itself back together, more whole than the one in the sky.',
    },
    'firefly-marsh-06': {
      title: 'Night-Blooming Flowers',
      text: 'A clump of little white flowers, easy to overlook by day, had opened wide in the night, the edges of their petals giving off a faint milky light. The traveler leaned close to smell them and found no scent at all, only a very soft rustling from the heart of the blossoms.',
    },
    'firefly-marsh-07': {
      title: 'The Firefly\'s Promise',
      text: 'A firefly circled the traveler\'s hand three times and settled on a reed, glowing, going dark, then glowing again, like a long, slow signal. The traveler waited until its last flicker, and only then saw a faded red string tied to a reed leaf.',
    },
    'firefly-marsh-08': {
      title: 'A Star in the Mud',
      text: 'A glittering fragment was embedded in the mud of the shallows, looking like nothing that belonged to this world. The traveler wiped it clean, and the fragment showed a whole, unbroken night sky, not a single star missing.',
    },
  },
}
