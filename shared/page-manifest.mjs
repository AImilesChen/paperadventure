import {localePath,localeCodes} from './locale.mjs';
import {translate} from './locale-text.mjs';
import {localizedPageMetadata} from './seo-localization.mjs';
import {accountSections} from './account-center.mjs';
import { themes } from './catalog.mjs';
import { guides } from './guides.mjs';

const page = (path, title, description, indexable = true) => ({ path, title, description, indexable });

export const englishPages = Object.freeze([
  page('/en/credits/', 'AI Credits | One Wallet for Sudoku & Online Puzzle Help', 'Buy shared AI credits for Sudoku and six online escape puzzles. Compare one-time packs, see help costs and manage one account wallet.'),
  page('/en/sudoku/points/', 'AI Credits', 'Continue to the shared AI credits wallet.', false),
  ...accountSections.map(section=>page(section.path,section.label+' | Account Center','Your private Paper Adventure account: games, progress, credits and purchases.',false)),
  page('/en/sudoku/', 'Online Sudoku | Progressive Levels & Solving Tips', 'Play progressive Sudoku levels with saved progress and thinking hints. Learn the rules, singles, locked candidates and pairs as you build your solving skills.'),
  page('/en/sudoku/levels/', 'Sudoku Levels: Progressive Puzzle Collections', 'Explore Sudoku puzzle collections with progressive levels. Progress from singles to candidate pairs, learn the difficulty stages and continue your next unlocked puzzle.', true),
  page('/en/sudoku/how-to-play/', 'How to Play Sudoku: Rules for Beginners & Practice', 'Learn Sudoku rules with a full-board first move, row-column-box conflict examples and three free beginner exercises. Understand notes, controls and verified completion.'),
  page('/en/sudoku/techniques/', 'Sudoku Techniques: Step-by-Step Lessons & Practice', 'Choose a Sudoku technique by what you can prove: compare forced placements and candidate eliminations, see small examples and open complete lessons with free practice.'),
  page('/en/sudoku/techniques/single-candidate/', 'Single Candidates in Sudoku: Explained with Examples', 'Learn how row, column and box constraints produce a single candidate. Follow a full-board example, inspect exclusions and try a free deduction.'),
  page('/en/sudoku/techniques/hidden-single/', 'Hidden Singles in Sudoku: Step-by-Step Tutorial', 'Learn to find hidden singles by checking every position for a digit. See full-board evidence, a counterexample and a separate practice exercise.'),
  page('/en/sudoku/techniques/locked-candidates/', 'Locked Candidates in Sudoku: Pointing Explained', 'Understand pointing locked candidates with full-board box-and-row evidence, justified candidate removals, a counterexample and practice.'),
  page('/en/sudoku/techniques/naked-pair/', 'Naked Pairs in Sudoku: Examples and Practice', 'Learn exactly when a naked pair is valid, which candidates it removes and why a third candidate breaks the pattern. Includes full-board examples and practice.'),
  page('/en/sudoku/play/', 'Play Sudoku Adventure', 'Continue your Sudoku adventure.', false),
  page('/en/sudoku/leaderboard/', 'Sudoku Leaderboard: Levels Cleared & Best Times', 'Compare Sudoku levels cleared and single-level best times. Learn how rankings work, record a personal best and choose to share your progress.', true),
  page('/en/', 'Printable Adventure Games for Kids', 'Explore printable adventure games for kids aged 6–12, with player PDFs and adult guides for home, birthdays and classrooms. Try a complete free game.'),
  page('/en/themes/', 'Home and Classroom Printable Adventure Worlds', 'Compare six Home adventures with six Classroom adventures. Celebration is the shared free world; the five other story worlds in each collection are different.'),
  page('/en/guides/diy-escape-room-for-kids/', "How to Make an Escape Room for Kids at Home", "Build a DIY escape room for kids with three paper clues, a secret message and a final code. Get the answers, hints and a no-lock setup for your table."),
  page('/en/guides/escape-room-birthday-party-at-home/', "Escape Room Birthday Party at Home for 6\u201312 Kids", "Plan an indoor escape room birthday party for 6, 8, 10 or 12 kids. Split teams, print clue packs and host a shared finale with no rented venue."),
  page('/en/guides/two-player-printable-escape-rooms/', "Printable Escape Rooms for Two Players at Home", "Compare printable two-player escape rooms for kids and families, from a free lighthouse mystery to a no-cut game. Check adult roles, supplies and age limits."),
  page('/en/escape-room-finder/', "Printable Escape Room Finder for Kids and Families", "Find a printable game by age, group size, setting, budget and prep. Compare free games and paid household mysteries for your family or birthday party."),
  page('/en/tools/secret-code-generator/', "Free Secret Code Generator for Kids | Printable PDF", "Make a printable secret message with a Caesar cipher or A1Z26 number code. Download a puzzle sheet and a separate answer key in A4 or US Letter."),
  page('/en/for-home/', 'Printable Adventure Games for Kids at Home', 'Choose a printable adventure for 2–12 kids aged 6–12. Start with a free birthday mystery, compare print counts and pick a story for your family.'),
  ...themes.flatMap(theme => [
    page(`/en/themes/${theme.id}/`, `${theme.title} Story World`, `Explore the ${theme.title} printable story world.`, false),
    ...Object.keys(theme.story).map(setting => page(
      `/en/themes/${theme.id}/${setting}/`,
      `${theme.availableSettings.includes(setting) ? '' : 'Archived | '}${theme.id === 'celebration' ? 'Free Celebration' : theme.title} Printable ${setting === 'home' ? 'Adventure Game for Kids' : 'Classroom Adventure Game'}`,
      `${theme.story[setting].title} by Paper Adventure: ${theme.story[setting].goal} Includes player materials and a ${setting === 'home' ? 'Host' : 'Teacher'} Guide in A4 and US Letter.`,
      theme.availableSettings.includes(setting),
    )),
  ]),
  page('/en/for-classroom/', 'Printable Classroom Adventure Games for Kids', 'Printable story adventures for classrooms, ages 6–12. Explore group missions, the free Celebration game, and Player Packs with Teacher Guides in A4 and US Letter.'),
  page('/en/escape-room-puzzles/', 'Free Escape Room Puzzles to Print or Play Online', 'Solve six free escape room puzzles for kids: decode symbols, follow routes and test clues. Play online or print the puzzle sheets and separate adult guide.'),
  page('/en/escape-room-games/', 'Printable Escape Room Games for Kids', 'Compare six printable escape rooms by age, group size, prep and price. Try the free lighthouse mystery or choose a US$9.99 household game.'),
  page('/en/escape-room-games/the-secret-of-fold-city/', 'The Secret of Fold City | Printable Spatial Escape Adventure', 'Turn and fold a shared paper city to uncover new roads. A4 and US Letter, adult guide and offline helper. Household edition US$9.99; cutting and glue required.'),
  page('/en/escape-room-games/the-last-letter-before-the-storm/', 'The Last Letter Before the Storm | Printable Escape Adventure', 'Choose routes, tools and a final handover in an original paper investigation. A4 and US Letter, adult guide and offline companion. Household edition US$9.99.'),
  page('/en/escape-room-games/the-clockmakers-thirteenth-hour/', "The Clockmaker's Thirteenth Hour | Printable Escape Adventure", 'Repair three changing paper scenes in six rounds. A4 and US Letter, standard and no-cut modes, adult guide and offline companion. Household edition US$9.99.'),
  page('/en/escape-room-games/the-midnight-masquerade/', 'The Midnight Masquerade | Cooperative Printable Mystery', 'Share private clues in six linked investigations. A4 and US Letter household kit, 18 private cards and offline companion. 3-6 players plus adult host. US$9.99.'),
  page('/en/escape-room-games/the-missing-seventh-carriage/', 'The Missing Seventh Carriage | Printable Mystery', 'Investigate a missing railway carriage in six linked paper missions. A household game for ages 9+, with A4 and US Letter PDFs and an offline companion. US$9.99.'),
  page('/en/escape-room-games/the-sleeping-lighthouse/', 'Free Printable Escape Room for Kids | Lighthouse', 'Download The Sleeping Lighthouse for 2–6 players aged 7–12. Get the English player PDFs, adult guide, hints and ending free. No sign-up required.'),
  page('/en/escape-room-games/the-sleeping-lighthouse/play/', 'Play The Sleeping Lighthouse', 'The optional companion for The Sleeping Lighthouse: check findings, reveal hints and restore the beacon with your printed materials.', false),
  page('/en/occasions/christmas/', 'Printable Christmas Games for Kids', 'Plan a Christmas paper adventure for ages 6–12. Fold gifts, share clues and make a winter display. See real materials, group setup and printing tips.'),
  page('/en/occasions/birthday/', 'Printable Birthday Party Games for Kids', 'Get a free birthday adventure game for 2–12 kids aged 6–12. Print the clues and host guide in A4 or US Letter. No account needed.'),
  page('/en/occasions/halloween/', 'Halloween Activities for Kids at Home', 'Plan a printable Halloween adventure for ages 6–12. Explore the story, paper-theatre activities, adult preparation and English or Chinese game packs.'),
  page('/en/guides/', 'Printable Adventure Game Guides for Parents & Teachers', 'Compare Home, Classroom and birthday game setups for ages 6–12. See real clue handouts, print-count examples, preparation checklists and step-by-step hosting guides.'),
  ...guides.map(guide => page(guide.path, guide.title, guide.description)),
  page('/en/how-it-works/', 'How Printable Story Adventure Games Work', 'Learn how to choose a ready-made or custom printable adventure, prepare the Player Pack and adult guide, and play at home or in a classroom.'),
  page('/en/create/', 'Custom Printable Adventure Games for Kids', 'Create a printable story adventure for ages 6–12. Choose Home or Classroom, inspect the free format, then review a personal plan after payment before PDFs are made.'),
  page('/en/samples/', 'Free Printable Adventure Samples', 'Explore the free Celebration story games for Home and Classroom, with Player Packs and adult guides in A4 and US Letter.'),
  page('/en/samples/home/', 'Free Printable Adventure Game for Kids', 'Download The Missing Birthday Chest free: a cooperative paper adventure for ages 6–12. Includes five checkpoints, a Player Pack and Host Guide in A4 or US Letter.'),
  page('/en/samples/classroom/', 'Free Printable Classroom Adventure Game', 'Try The Adventure Club’s First Badge free for ages 6–12. Download the Player Pack and Teacher Guide in A4 or US Letter for teacher-led crews of 2–6.'),
  page('/en/pricing/', 'Game & AI Credit Pricing', 'Compare printable adventure prices and shared AI credits for Sudoku and six online escape puzzles. Get 100 credits for $2.99 or 300 for $6.99. One-time purchases, no subscription.'),
  page('/en/about/', 'About Paper Adventure Workshop', 'Meet the publisher behind Paper Adventure. Explore printable story games, online puzzles and Sudoku, see our content checks and find support.'),
  page('/en/contact/', 'Contact Paper Adventure | Game Help & Corrections', 'Contact Paper Adventure about game instructions, printing, downloads or guide corrections. Find our support email and help linked to your purchase.'),
  page('/en/help/', 'Help with Printable Adventures', 'Find your orders and downloads, solve printing problems, get help with stopped custom games, or request a refund.'),
  page('/en/help/start/', 'Getting Started', 'Prepare the Player Pack and adult guide, set up the opening materials, use hints and guide the group through the ending.'),
  page('/en/help/print/', 'Printing Help', 'Extract your ZIP, choose A4 or US Letter, check actual-size printing and prepare player pages separately from the answers.'),
  page('/en/help/recover/', 'Order Recovery', 'Sign in with your purchasing email, find paid orders and download the Player Pack and adult guide.', false),
  page('/en/help/report/', 'Report a Problem', 'Open your paid order to report missing or faulty files, review a stopped game, or submit a refund request.'),
  page('/en/my-adventures/', 'My Adventures', 'Access saved adventure ideas and verified orders in your adult account.', false),
  page('/en/checkout/', 'Adventure Checkout', 'Review your selected adventure before continuing through the current Stripe test checkout.', false),
  page('/en/checkout/demo/', 'Checkout Preview', 'Review an adventure order without placing a payment.', false),
  page('/en/orders/', 'Adventure Order', 'View the status and files for a verified adventure order.', false),
  page('/en/orders/demo/', 'Adventure Order Preview', 'Preview the order and file delivery flow.', false),
  page('/en/account/', 'Sign in to Paper Adventure', 'Sign in with Google to access your adult adventure account.', false),
  page('/en/privacy/', 'Privacy Notice', 'How Paper Adventure handles information for free downloads and adult Google sign-in.'),
  page('/en/terms/', 'Terms of Use and Sale Review', 'Review the current terms topics for Paper Adventure.', false),
  page('/en/cookies/', 'Cookies and Similar Technologies Review', 'Review the current cookie and storage information for Paper Adventure.', false),
  page('/en/refunds/', 'Refund and Cancellation Review', 'Review the current refund and cancellation information for Paper Adventure.', false),
]);

export const publicPages=Object.freeze(localeCodes.flatMap(locale=>englishPages.map(record=>({...record,path:localePath(record.path,locale),...localizedPageMetadata(record,locale),locale}))));
export const pageFor = pathname => publicPages.find(page => page.path === pathname) ?? null;

