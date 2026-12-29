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
    rainbud: { name: 'Rainbud Shoot', blurb: 'A crisp shoot that pokes up before the rain. 15 growth minutes to a clean, green crunch.' },
  },
  destinations: {
    'near-forest': { name: 'Edgewood Trail', blurb: 'Ferns, acorns, and an old signpost; small, quiet discoveries.' },
    'windbell-valley': { name: 'Windbell Valley', blurb: 'When the wind passes through the valley, it leaves a faint, broken chiming in its wake.' },
    'firefly-marsh': { name: 'Firefly Marsh', blurb: 'Little lamps drift on the water; the marsh is brighter at night than by day.' },
    'wickholm-cape': { name: 'Wickholm Cape', blurb: 'A cape in the sea mist, where the tide marks the steps and a lamp stays awake.' },
    'ember-spring': { name: 'Ember Spring', blurb: 'A sheltered hollow where the ground still holds warmth: pale steam rises from stone pools, and frost gathers only at the rim.' },
    'saltmirror-flats': { name: 'Saltmirror Flats', blurb: 'A shallow salt lake after rain lays the sky underfoot: the crust turns white, the water lies still, and clouds pass slowly across its surface.' },
    'highmoor': { name: 'Highmoor', blurb: 'A high moor above the clouds: grass hugs the cliff edge, and a slow cloudfall spills into the cloud sea below.' },
  },
  companions: {
    axi: { name: 'Axi' },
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
    glowgrass: { name: 'Glowgrass Seeds', desc: 'The faint glow Yunzhou carried back from the creek bank in Windbell Valley has taken root on the island. Unlocks glowgrass, which needs 80 growth minutes.' },
    rainbud: { name: 'Rainbud Shoot Seeds', desc: 'Unlocks Rainbud Shoot seeds: 15 growth minutes to harvest, a fit for 15-minute focus. Longer focus sessions still harvest it only once.' },
    'windbell-valley': { name: 'Windbell Valley Route', desc: 'With 4 unique discoveries gathered, Yunzhou can set out for Windbell Valley.' },
    'firefly-marsh': { name: 'Firefly Marsh Route', desc: 'With 12 unique discoveries gathered, Yunzhou can set out for Firefly Marsh.' },
    'wickholm-cape': { name: 'Wickholm Cape Route', desc: 'With 20 unique discoveries gathered and the rare discovery “A Star in the Mud” found, Yunzhou can follow the answering light to Wickholm Cape.' },
    'ember-spring': { name: 'Ember Spring Route', desc: 'With 28 unique discoveries gathered, Yunzhou can follow the warmth rising from the seams and set out for Ember Spring.' },
    'saltmirror-flats': { name: 'Saltmirror Flats Route', desc: 'With 36 unique discoveries gathered, Yunzhou can follow the thin line of light across the white salt and set out for Saltmirror Flats.' },
    'highmoor': { name: 'Highmoor Route', desc: 'With 48 unique discoveries gathered, Yunzhou can follow the clear wind above the clouds and set out for Highmoor.' },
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
    'wickholm-cape-01': {
      title: 'The Lamp in the Mist',
      text: 'The mist began to thin from the water up. First came a little sky, then a cape, and last of all a lamp, rising out of the fog. Its beam swung slowly across Yunzhou’s tail, moved on, and swung back, as if to make sure. Yunzhou lifted the lantern a little higher, and a small ring of gold opened in the mist.',
    },
    'wickholm-cape-02': {
      title: 'The Steps the Tide Writes',
      text: 'When the tide drew back, the stone steps came out one by one, from the lighthouse door down to the water. Each step bore a faint white line with a date chalked beside it; the top step read “tonight,” the chalk gone soft in the damp. Yunzhou flew low along the steps, a shadow sliding over the stone. When Yunzhou turned back, the tide had already caught up and was taking that shadow back, one step at a time.',
    },
    'wickholm-cape-03': {
      title: 'The Postbox Facing the Sea',
      text: 'At the end of the path, an old postbox was set into the stone wall with its mouth turned to the sea, not the road. One letter had not been pushed all the way in; a corner of the envelope showed, addressed to no street, only “for the sea.” Yunzhou brushed the iron with a cloud wing. Something rustled inside. None of the letters had been taken. None had been sent back. They only waited there, lined up and quiet, like a whole box of messages for the tide.',
    },
    'wickholm-cape-04': {
      title: 'The Second Cup',
      text: 'The little house below the lighthouse was tidy to a fault: the broom by the door stood straight, every brass latch on the windows pointed left, and the firewood was stacked just so. Yet two cups sat on the windowsill, one full of tea, the other empty. A small piece of lamplight lay in the empty cup, as if someone had just poured for a guest and turned back to tend the lamp. Yunzhou paused at the window; the lantern swayed once, and the light in the empty cup swayed back.',
    },
    'wickholm-cape-05': {
      title: 'A Letter Without an Address',
      text: 'A square of paper lay by the window, a small stone holding down each corner. The handwriting was light, as if afraid of waking the ink: “To the guest who comes through the mist: the path is narrow, so fly slowly. Tea is on the windowsill. If it cools, I’ll pour another.” Yunzhou leaned in and read it twice. The second time, one corner of the paper curled up by itself, like a nod.',
    },
    'wickholm-cape-06': {
      title: 'Dusk in the Lamp',
      text: 'There was no flame in the lantern room at the top of the lighthouse. Inside the glass, the warm light was a small piece of dusk, turning slowly around the wick and drawing the wick’s shadow into a long, thin coastline. Yunzhou brought a nose close to the pane; the dusk came close too, like another quiet animal, looking back through the glass.',
    },
    'wickholm-cape-07': {
      title: 'The Keeper’s Log',
      text: 'A window below the lighthouse had been left open a crack. Yunzhou drifted close, and the wind turned the notebook on the sill to its newest page. “Seventh night, fog. No boats. One small light came from the marsh, stayed a while, and left.” “Eighth night, fog. The small light came again. I answered three times. It answered twice.” At the bottom, a fresh line was still wet: “If it comes tonight, I will leave the window open.”',
    },
    'wickholm-cape-08': {
      title: 'The Keeper of the Lamp',
      text: 'Just before dawn, someone stood on the wooden walkway at the top of the lighthouse, in an old coat the color of sea fog, a small lamp in one hand. They did not wave. They lifted the lamp and flashed it three times. Yunzhou’s lantern flashed three times, then once more. “All three this time,” the keeper said, the corner of their mouth lifting. “The extra one goes in the log too. I’m Axi. I keep this light.” The wind opened a seam in the mist, and light from the doorway spilled out, laying a small piece of dusk on the floor. Yunzhou followed the little lamp inside.',
    },

    // 3C-12 Ember Spring
    'ember-spring-01': {
      title: 'The Steam Arrives First',
      text: 'Before the water came into view, there was steam in the air. The mouth of the hollow was narrow; Yunzhou had only just slipped in along the rock wall when a pale thread of steam drifted across its path, carrying the smell of warm stone. A thin veil of moisture gathered on the lantern glass, and the starlight inside softened into a small round blur. Yunzhou drifted a little further in; behind the steam, a fine trickle of water could be heard.',
    },
    'ember-spring-02': {
      title: 'The Pool That Never Freezes',
      text: 'Deep in the hollow lay a small, round pool, so clear that every pebble on its floor showed. A thin ring of frost hugged the rim, white and sharply drawn; it went no farther than the stone’s edge. Just inside the rim, the water was warm, without a trace of ice, and steam rose slowly along the surface. Yunzhou flew half a circle along the rim; where a cloud wing tip brushed the stone, the frost gave way and showed the warm color beneath.',
    },
    'ember-spring-03': {
      title: 'Warmth in the Seams',
      text: 'On the big leeward boulder, a last scrap of snow still lingered in the shade of a crack, half unwilling to melt. Yunzhou settled and laid one cloud wing gently against the stone. The rock was warm; the warmth seeped up through the seam and crept slowly along the wing. Where it touched, the snow nearest the stone melted first, turning into a small pool of clear water that trickled down into the crack, and a thread of steam rose from the seam, so faint it was almost invisible.',
    },
    'ember-spring-04': {
      title: 'The Old Ladle',
      text: 'On a flat, warm stone beside the pool rested an old wooden ladle. Its bowl was worn round by water, its handle carried a shallow dent where a grip had held it, and the wood was flushed red by the steam. Yunzhou dropped lower and circled halfway around it: all was quiet, with no voices anywhere, only a little water left in the bowl, still holding the reflection of the rising steam. Someone had once scooped from the pool and rested here, then set the ladle back down and gone — a long while ago.',
    },
    'ember-spring-05': {
      title: 'Written in Steam',
      text: 'On the cold slab across the pool, the steam slowly gathered into a crooked white mark, like a written character, like a little stream that had not finished running. Yunzhou leaned closer, but before its shape could settle, the next breath of warmth drifted over, moistened the mark, stretched it longer, and turned it back into beads of water that slid down the stone. Nothing was left behind; the steam had written it, and the steam had taken it back.',
    },
    'ember-spring-06': {
      title: 'Rain Underground',
      text: 'The low pool was smaller than the others, yet a steady string of tiny bubbles kept rising through it. Each bubble broke at the surface with a soft patter, like rain falling far below thick stone. Yunzhou settled by the rim and listened for a long while; the water was warm, but the rain-sound was cool, as if the warmth from deep underground had come so far to get here that it arrived sounding like rain.',
    },
    'ember-spring-07': {
      title: 'The Warm-Place Flower',
      text: 'At the rim where the steam rose thickest, a few pale flowers leaned out of a hot crack in the stone. Their petals were thin enough to let light through, almost cream, with a speck of warm orange at each heart; frost still ringed the stone outside, but the flowers seemed not to know the cold — heads close together, opening in no hurry. Yunzhou brought a nose gently near, and the hearts gave back a little warmth; the dewdrops on the petals trembled, but did not fall.',
    },
    'ember-spring-08': {
      title: 'Warm Wings',
      text: 'Deep in the hollow lay a broad, flat slab, warmed through by the ground beneath. Yunzhou flew down and slowly folded its cloud wings in, then let them loosen and spread across the stone, so the warmth could creep up through its belly, inch by inch. The lantern came to rest beside it with its light turned low, just enough to hold a small ring of stone. Eyes half closed, Yunzhou let the pale steam rise past its nose and drift away. This time it was in no hurry to go anywhere; the hollow held it close, and it stayed there, quiet and warm.',
    },

    // 3D-04 Saltmirror Flats / Highmoor
    'saltmirror-flats-01': {
      title: 'The Sky Underfoot',
      text: 'The rain had only just stopped. A thin sheet of water lay over Saltmirror Flats, and as Yunzhou skimmed along its surface, the whole sky was suddenly underfoot — clouds drifting beneath its belly, nearer than the sky overhead and quieter. Yunzhou dipped one cloud wing; ripples spread from the wing tip and pushed the clouds into slow rings of reflection. In the water there was only daylight, cloud shadow, and the white of salt — bright and clear, yet keeping nothing.',
    },
    'saltmirror-flats-02': {
      title: 'Salt Flowers',
      text: 'At the edges of the salt crust’s cracks grew clusters of tiny salt flowers. They spread flat against the ground, petal pressed on petal, their facets thin and clear like little panes polished by wind; when the daylight touched them, each one brightened. Yunzhou brought its nose down to sniff, but the salt flowers had no scent, only a trace of clean moisture. It did not touch them; it only hovered above and watched until that small brightness merged into the wide white of the salt.',
    },
    'saltmirror-flats-03': {
      title: 'The Whiteness at Noon',
      text: 'At noon, Saltmirror Flats is white without an edge. The sky is white and the ground is white; far crust and near shallow water run into each other, and as Yunzhou flies across, it can hardly tell where sky ends and land begins. It narrows its eyes to a slit before it can make out a faint shadow following below a wing tip; the small star in its lantern still glows, a grain of warmth in so much white. Looking closer, it finds one thread of pattern on the salt where water has run, leading the way.',
    },
    'saltmirror-flats-04': {
      title: 'Water Under the Crust',
      text: 'The salt crust looked solid, yet when the wind passed, a hollow echo came from beneath it. Skimming the surface, Yunzhou could hear a thin thread of water moving under that shallow white layer, now near, now far, like a small stream hidden inside an empty shell. It tapped the crust gently with one cloud wing tip; the surface dipped into a shallow dent, dark water seeped up through a crack, and after a moment, new salt slowly sealed it over. Yunzhou lowered its body until its nose almost touched the salt, and heard the water below change direction.',
    },
    'saltmirror-flats-05': {
      title: 'The Salt-Maker’s Rake',
      text: 'The salt rows lay in long, even lines, nearly the same width from end to end, as if someone had once gathered the salt carefully into rows. At the head of one row leaned an old wooden rake, its teeth worn short by salt, its handle polished smooth by use. Yunzhou dropped lower and flew slowly along the rows; its cloud wings stirred only a pinch of grains at the edge. It left the rake untouched and circled halfway around it. At the far end there was no house and no one; the wind passed over the rows, counting line by line.',
    },
    'saltmirror-flats-06': {
      title: 'Salt Waves',
      text: 'When the wind rose, white waves began to run across Saltmirror Flats. They were not water: the wind was pushing tiny salt grains along the crust, piling a low ridge with each step and smoothing the last one away with the next. Yunzhou flew low with the wind, grains tapping softly against its belly and the edges of its wings, a dry rustle like a very light rain. It stayed low, following the white lines until each wave quieted where the wind stopped and fell back into a flat sheet of salt.',
    },
    'saltmirror-flats-07': {
      title: 'After the Rain',
      text: 'After the rain stopped, the water on Saltmirror Flats began to withdraw under the salt crust. The shallow hollows in the low ground brightened first, one after another, each holding a small piece of sky. Yunzhou flew low along the water’s retreat and watched the daylight brighten the pools; at the edge, the last small pool slowly shrank until only a single bright grain of salt remained. Yunzhou paused and waited, and ahead another shallow hollow lit up. Each one kept a little piece of sky until the water was gone, and only then did the sky draw back with the last ring of light.',
    },
    'saltmirror-flats-08': {
      title: 'What the Birds Wrote',
      text: 'A string of bird tracks lay on the thin salt, fine strokes and dots that from a distance seemed almost to mean something. Yunzhou circled halfway around above them and saw the marks run along the crust in stretches, now sparse, now thick, like a line of writing left unfinished. It brought its nose near and saw how shallow each print was, deeper at the pointed tip and fainter at the back, the kind of mark a few more passes of wind would smooth away. Yunzhou did not try to guess what the writing said; it only lingered above a little longer.',
    },
    'saltmirror-flats-09': {
      title: 'Where the Mirror Ends',
      text: 'Here the shallow water stopped, and beyond it stretched a dry salt crust, a white that felt almost rough; only a thin wet hem divided the two. On the water side, sky and cloud were soft and shivered in the wind; on the crust side, the white stood firm, thin flakes curling up along the cracks. Yunzhou flew slowly along the border, one cloud wing over the water, one over the salt; the shadow of a wing tip was swallowed by the water, then fell on the crust, as it followed that edge from close by to the horizon.',
    },
    'saltmirror-flats-10': {
      title: 'The Lantern in the Mirror',
      text: 'As the light began to dim, only a thin film of water remained on Saltmirror Flats, bright as another small piece of sky. Yunzhou flew low, and the starlight in its lantern fell into the water, kindling a small halo on the surface. The water shivered once; the halo broke into petals, scattered, and slowly gathered back together. There was nothing else in it, only Yunzhou’s own lantern. Yunzhou lifted the lantern a little, and the light in the water rose with it, staying near — quiet, unhurried.',
    },
    'saltmirror-flats-11': {
      title: 'The Whole Sky',
      text: 'The wind stopped at once. The shallow waters of Saltmirror Flats joined here and there until they became one whole sheet, holding the whole sky beneath it. Clouds moved overhead and underfoot; the same clouds, the same white, only the lower layer was nearer, each bright edge clear. Yunzhou hovered between these two skies, flying low, cloud wings almost brushing the water. Wherever it turned, the sky on that side gently gave way and joined again, as if it had never been parted.',
    },
    'saltmirror-flats-12': {
      title: 'A Star of Salt',
      text: 'A small cluster of crystals on the salt caught the light, and pinprick points kindled one by one. Yunzhou lowered its nose to see these points had not fallen from the sky: they grew on the edges of the salt, some hidden in a crystal face, some showing only at a certain angle, as if the salt itself had grown a field of stars. It moved its lantern farther off, and the lights remained; with its nose closer, it heard a tiny crackle between the grains. The sky was high above, the salt before its eyes, yet the stars seemed to grow from that whiteness.',
    },
    'highmoor-01': {
      title: 'The Cloud Stair',
      text: 'The clouds up high lay in layers. The lowest still held the smell of rain; it brushed damp and cool across Yunzhou’s cloud wings and left beads at the tips. Higher up, the clouds thinned and the wind turned dry; it passed between nose and wings, and the beads dried one by one. At the top only a few pale threads of cloud lingered, like steps rising one above another. Yunzhou drifted up along them; when it passed the last layer, the view opened — the cloud sea spread below, and the air was so clear it looked blue.',
    },
    'highmoor-02': {
      title: 'The Rain Below',
      text: 'Below the clouds, it was raining. Looking down from the cloud tops, Yunzhou saw only a pale gray floor of cloud. Now and then the wind lifted a corner and showed the rain underneath, slanting down in long gray threads into the gray below. The sound rose through the thick cloud, muffled, like rain falling a long way off. Yunzhou lowered its belly close to the cloud and slid forward, cloud wings held level, wing tips and underside perfectly dry. It tilted its head and touched the cloud top with its nose; all it felt was a small coolness.',
    },
    'highmoor-03': {
      title: 'The Cloudfall',
      text: 'Where cloud gathered thick at the cliff edge, it spilled over. No sound of water, only a very soft rush, like a wide bolt of white cloth slowly drawn out by wind. The front of the cloudfall broke into tufts halfway down, lifted back by a rising draft, and piled in layers against the cliff. Yunzhou hovered beside the rim and watched a whole fall of cloud drop from the meadow’s edge into the cloud sea, reaching the bottom without a sound. It gathered its cloud wings and let the wind hold it. It watched, absorbed, until it remembered to fly on.',
    },
    'highmoor-04': {
      title: 'The Grass Above Weather',
      text: 'The grass on the moor grew short, packed close to the ground. When wind came off the cliff, the meadow bent first, turning up a layer of silver leaf-backs, then slowly lifted again. Yunzhou dipped a cloud wing tip and brushed across the grass tops. The blades were soft but tough; beneath the stems lay only a thin skin of soil with small stones, and pale roots showed between the tufts, gripping the rock and holding the whole meadow to the moor. Yunzhou bent its nose down and breathed in: nothing but cool, bitter grass and the warmth of sun on thin soil.',
    },
    'highmoor-05': {
      title: 'The Quiet Halfway',
      text: 'Halfway up the mountain was a level stone shelf, its edges worn round by wind. Yunzhou had climbed against an upward current; here the current thinned, its cloud wings slackened, and it dipped before catching itself. There were no flowers, and no water — only a little soil and a few small stones in the cracks. Yunzhou folded its cloud wings and settled. So still that it could hear the crackle of the star in its lantern. The wind paused, and even the cloudfall drew far away. It rested its nose on the cool stone, waited for its breathing to slow, and flew on.',
    },
    'highmoor-06': {
      title: 'The Tarn Above Clouds',
      text: 'In a hollow of the moor lay a small, shallow tarn, ringed closely with grass like a rough clay bowl filled with sky. Only a small patch of cloud rested in it; a breath of wind wrinkled the surface into bright fine lines, then stilled, and the lines slowly closed again. The shallows showed round stones and fine sand; the water was cold and smelled faintly of grass roots. Yunzhou lowered its head and touched the surface with its nose. The patch of sky swayed, but did not break, and settled back into the small circle the grass held for it.',
    },
    'highmoor-07': {
      title: 'Where the Wind Starts',
      text: 'On both sides of the notch the grass leaned one way; through the gap, air pushed out. As Yunzhou came near, a coolness pressed its nose and it backed away. This wind did not feel as if it had come from far off; it felt as if it had just risen here — first grass moved, then cloud threads were drawn straight, reaching past the cliff. Yunzhou turned its nose toward the wind’s source and let its cloud wings open back; lantern light bent low. The wind pressed past, out over the cloud sea. Yunzhou kept the source in mind and flew into the wind.',
    },
    'highmoor-08': {
      title: 'The Highest Star',
      text: 'As the sky darkened, the moor grass dimmed first, and the cloud sea lost its daytime brightness, turning deep blue. One star came out above the cliff. It did not flicker or hurry to draw out others; it simply stayed. Yunzhou lifted its nose to look. It was so small, so high, that a little more flight might have reached it; yet when Yunzhou flew higher, the star stayed where it was, not a shade larger. Yunzhou stopped chasing and hung in the wind to watch. Starlight settled on its lantern glass, a small cool point beside the warm light already there.',
    },
    'highmoor-09': {
      title: 'When the Clouds Draw Back',
      text: 'The cloud sea was not one solid piece. Wind from two directions pushed it slowly apart, opening an uneven seam. At first it was only a dark line; then it widened, showing water far below, deep blue. A single point of light rested on the water, small as a star fallen into that blue; beside it a few white lines were drawn long by the wind. Yunzhou hovered above the seam and lowered its nose but did not fly down at once. The point of light shone quietly, very far off. Yunzhou watched a long while before slowly drawing its eyes away.',
    },
    'highmoor-10': {
      title: 'The Island Below',
      text: 'The clouds drew back a little more. On the very deep water floated a small patch of dark green, its edge traced by light, its trees faint shadows — a grass seed on blue. Yunzhou knew that island; it rested there. On one side a single warm yellow light showed, steady even from here. Yunzhou stopped above the seam and did not dive. It lowered its nose a little and looked a long while. It had always looked up at cloud from the island; looking down from cloud for the first time, it saw how small its own place was, and how still.',
    },
    'highmoor-11': {
      title: 'Looking Back',
      text: 'The grass at the cliff edge was pressed low by wind, and the clouds below drifted slowly. Yunzhou was flying upward; a short way on, it slowly turned and brought its nose back toward the blue behind. Far off, the small island was only a faint point of gold, like a star held in daylight. It did not fly back, nor linger; it held its cloud wings steady, looked back a while, and let the clouds pass beneath. The wind pushed at its back. It faced forward and flew on; the small light behind stayed where it was.',
    },
    'highmoor-12': {
      title: 'The Cloud Sea Blooms',
      text: 'When fog crept up from the cloud sea to the cliff edge, the small flowers at the meadow’s rim opened. Not one clump but a dense spread from grass roots to edge, pale violet and milk white, each no bigger than a rice grain. Cold fog brushed the petals; beads hung at their edges, unwilling to fall. Yunzhou brought its nose to one bloom and breathed a faint sweetness, cool and clean. Their roots held in broken stone under the turf; when wind came, the flowers bent. As fog came up, they opened one after another, coloring the border of cloud and grass pale violet.',
    },
  },
  mail: {
    letters: {
      'axi-1': {
        title: 'A Letter with an Address',
        salutation: 'To you on the island,',
        opener: 'Yunzhou came back from the direction of the island and stayed by the sill a little longer than usual. I took that to mean someone on the island would read a letter. So I am trying one. If the address is wrong, leave it on the sill; the tide knows its way here, and it will bring the letter back to me.',
        body: [
          'I usually put letters into that old postbox facing the sea, with “for the sea” on the envelope. They do not need an answer. It is like speaking to the water: if the surface sends back a ring or two, that counts. I am not yet practiced at writing to a particular person. Today I put something else on this envelope. The pen stopped for a moment; the ink gathered thicker than usual.',
          'Nothing much happens here. The glass in the lantern room is wiped once a day; the tide writes the stone steps once a day and then takes them back. I mark the tide, the fog, and now and then “no boats.” None of this is worth a letter of its own. Yet once the paper was open, it seemed there was more to write than that.',
          'I don’t know what days are like on the island. Yunzhou often flies toward the island and comes back with grass and the smell of sun-warmed soil on its cloud wings. There must be fields there, and wind, and someone who lets a day go by quietly. If this letter does reach you, a few lines back will do. It need not be long, and there is no hurry.',
        ],
        signOff: '— Axi',
        replies: {
          'axi-1-a': 'The address is right; the letter arrived. It’s windy on the island today. The papers I had just stacked were blown loose again; I put them back, sat down, and read your letter twice. Where do the letters marked “for the sea” end up?',
          'axi-1-b': 'The address is right; the letter arrived. “No boats” can go in a log, too — I thought about that for a while. The island has days like that: nothing to report, and still I would not cross them out.',
        },
      },
      'axi-2': {
        title: 'The Second Cup on the Sill',
        salutation: 'To you on the island,',
        openerVariants: {
          'axi-1-a': 'You asked where the letters marked “for the sea” go. Nowhere. They are all still in the postbox. The tide doesn’t take letters; it only takes the days written on the steps. When one gets damp, I take it out to air, then put it back.',
          'axi-1-b': 'You said the island has days like that: nothing to report, and still you would not cross them out. I wrote that down. Today “no boats” took longer to write than usual.',
        },
        body: [
          'The second cup was on the sill again today. One cup for tea, one left empty. A small piece of lamplight lay in the empty one; the window is still open a crack, and when the wind comes in, the lamp sways and the light in the cup sways after it. I don’t usually explain it. If anyone asks, I say it is company for the sill — when the lamp shines down, there may as well be a cup to catch the light.',
          'When Yunzhou comes by, it brings the lantern up to the rim. Once the cup is full of light, it backs away. It doesn’t drink tea, and understands that cup better than anyone. I moved the cup half an inch in from the edge, so the night wind won’t knock it over.',
          'What sits on your windowsill on the island? Tell me one thing next time you write. If there is nothing you keep there on purpose, tell me which way the wind came from today.',
        ],
        signOff: '— Axi',
        replies: {
          'axi-2-a': 'On my sill is a bowl with a chipped rim, holding a few berries I picked today. When the wind comes through the crack, the bowl taps the wall softly, like it is counting the days. I think I know why your empty cup stays on the sill: it holds lamplight, and that makes it fuller than most full cups.',
          'axi-2-b': 'My sill isn’t fussy: a jar of seeds kept for planting, and a round stone I picked up from the shore. The wind came from the east today and billowed the cloth I’d hung out to dry. I keep forgetting to put the stone away; after a while it seems it was always there.',
        },
      },
      'axi-3': {
        title: 'Days Without Boats',
        salutation: 'To you on the island,',
        openerVariants: {
          'axi-2-a': 'You said the empty cup holds enough light to make it fuller than most full cups. I looked this morning, and a small ring of the night’s damp had gathered at its bottom. You read it exactly right.',
          'axi-2-b': 'You said the round stone you keep forgetting to put away has come to seem as if it was always there. I have one on my sill too, to weigh down letters. It is holding this one now. It has left a faint mark in the corner, right beside the fold.',
        },
        body: [
          'Fog came in here last night. Only the topmost step was still showing; sea and sky were gone. I wiped the glass in the lantern room twice before the small piece of dusk inside it settled into a steady glow. No boats passed. There was no sound of waves, only the wick ticking now and then.',
          'I sat down at the desk and opened the log as usual: tide, fog, no boats. At “no boats” my pen stopped. I have written those two words for years without thinking anything was missing. This time I wanted to add a line after them: A letter from the island. Received. It seemed too short, so I added a few more words: The lamp is still lit.',
          'There is no column for that in the log. I wrote it in pencil at the foot of the page, then laughed a little at myself — as if I were reporting to someone, or mentioning a thing that required no report at all. Perhaps the part worth writing down is not the fog, but this: while the lamp is lit, I know one window far off is lit too. The glass still needs wiping and the tide still needs marking; only now the pen rests a little steadier in my hand.',
          'Is your window lit tonight, on the island? You don’t need to keep a lamp burning for me. Just tell me.',
        ],
        signOff: '— Axi',
        replies: {
          'axi-3-a': 'It’s lit. There’s a candle on the sill, half burned down; when the wind comes in, the flame leans over and then stands straight again. I’ve moved my chair closer. While you wipe the glass, this little light is here too.',
          'axi-3-b': 'It’s lit. No lamp tonight — the moon had fallen into a basin of water, so I carried the basin to the window. That counts as a light. There is hardly any wind; the moon on the water has barely moved. If your log is still a line short, write: The island window has borrowed some moonlight.',
        },
      },
      'axi-4': {
        title: 'The Extra One',
        salutation: 'To you on the island,',
        openerVariants: {
          'axi-3-a': 'You said you had a candle, that the flame leaned over when the wind came and then stood straight again, and that you pulled your chair closer. I tried the same for a while: no lamp on, just sitting by the window, watching the fog draw back from the glass in a thin strip. The lighthouse lamp was behind me, and it was light enough.',
          'axi-3-b': 'A moon in a basin of water, carried to the window, counting as a light. I have kept that idea. The fog thinned a little last night and the moon came out; I set a basin of water on my sill too. The light in it trembled once, as if someone had answered from far off.',
        },
        body: [
          'The tide went out low this morning and left more of the steps showing than usual. I turned to the first page of the log: weather, tide, no boats. I did not know then what would come after: a letter with an address, a second cup on the sill, one lit window.',
          'The three flashes are the signal for passing boats. The extra one was never part of the agreement. I put it in the log as it happened; without it, three flashes would have been only three. Looking back, I think friendship begins with that extra one: nothing has to be answered, and no lamp has to be seen by anyone; yet you answer once more, write one more page, set out one more cup.',
          'I don’t often say the word “friend.” There is no column for it in the log. Today I wondered: if there were, what would go there? Nothing else first: you, on the island. Yunzhou is waiting outside the window. I’ll leave this one unsealed — until your reply comes.',
        ],
        signOff: '— Axi',
        replies: {
          'axi-4-a': 'Then add the column. Call it “Replies.” Three flashes are for passing boats; the extra one is for knowing someone is there.',
          'axi-4-b': 'Nothing else first — you, on the island. I’ll take that line. My own log is simpler; I keep it on the sill: the lamp is lit, the letter came, someone answered the extra flash.',
        },
      },
    },
    keepsake: {
      eyebrow: 'A page kept by Axi',
      title: 'For a Friend on the Island',
      openerVariants: {
        'axi-4-a': 'You named the column “Replies.” I wrote it in. Three flashes are a signal; the extra one is for knowing someone is there. When I had finished, I set the pen down on the sill and found I wanted to keep a page for you.',
        'axi-4-b': 'You said you keep your log there on the sill: the lamp is lit, the letter came, someone answered the extra flash. Three lines, neater than any page I have kept. I read them over a few times, and found I wanted to keep a page for you.',
      },
      body: [
        'This page does not record the tide or the weather. It records a postbox facing the sea that took an island address for the first time; a second cup on the sill; one lit window on the island; the extra flash after three; and letters that never had to be long, every one of them read to the end.',
        'Tomorrow the tide will write the steps again, and the fog will come back. The glass will still need wiping and the log will still need keeping; only now there is someone to write into the weather. I set down the word “friend” on this page — not as a title, but as something already folded and kept.',
        'This is as far as the letters need to go. It is no small trip for Yunzhou, and there is no hurry to clear the sill. Keep this page with you; the window stays at Wickholm Cape. When you want to read the letters again, open them — there is no need to wait for a new one.',
      ],
      signature: '— Axi',
    },
  },}
