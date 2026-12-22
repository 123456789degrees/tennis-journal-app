import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useRef, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Copyright } from '@/components/copyright';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Logo } from '@/components/ui/logo';
import { Wordmark } from '@/components/ui/wordmark';
import { ZoomableImage } from '@/components/zoomable-image';
import {
  BrandFonts,
  MaxContentWidth,
  Radius,
  Spacing,
} from '@/constants/theme';
import { getCurrentPlayerId } from '@/data/storage';
import { useCountUp } from '@/hooks/use-count-up';
import { useTheme } from '@/hooks/use-theme';
import { enforceInactivityTimeout } from '@/lib/session-activity';
import { supabase } from '@/lib/supabase';

const MATCHES_STAT_THRESHOLD = 50;

const SITE_URL = 'https://www.matchmindtennis.com/';

const STRUCTURED_DATA = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}#website`,
      url: SITE_URL,
      name: 'MatchMind',
      alternateName: ['MatchMind Tennis', 'matchmindtennis.com'],
    },
    {
      '@type': 'WebApplication',
      name: 'MatchMind',
      url: SITE_URL,
      applicationCategory: 'SportsApplication',
      operatingSystem: 'Web, iOS',
      description:
        'A tennis match journal for junior players: log matches by typing or talking, scout opponents, and get AI-generated game plans and practice plans.',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: {
        '@type': 'Person',
        name: 'Joshua Hsu',
        description: 'Junior tennis player and student developer',
      },
    },
  ],
});

// This is the first thing anyone sees at matchmindtennis.com now — signed
// in or not. A signed-in player gets a "Go to your matches" shortcut
// instead of getting silently redirected past the page every time; a
// logged-out visitor gets "Log in" / "Get started". Written for the people
// who'd actually be reading it cold — a junior competitive player deciding
// whether this is worth their time, or a parent skimming over their
// shoulder — not as internal documentation of how the app works.
export default function Index() {
  const router = useRouter();
  const theme = useTheme();
  // Bigger type and side-by-side layouts on a laptop/desktop; phones keep
  // the stacked, smaller sizes so nothing overflows.
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  // Explicit pixel size (not aspectRatio -- see beforeAfterImage below):
  // two side by side up to 420px wide each, or one full-width per row on a
  // phone. Height keeps the images' shared 280:337 shape.
  const beforeAfterWidth = Math.min(420, wide ? (width - 64 - 32) / 2 : width - 64);
  const beforeAfterSize = { width: beforeAfterWidth, height: (beforeAfterWidth * 337) / 280 };
  // null while still checking — the CTAs default to logged-out copy during
  // that brief window rather than blocking the whole page on it.
  const [isLoggedIn, setIsLoggedIn] = useState<boolean | null>(null);

  useEffect(() => {
    enforceInactivityTimeout().then(() => {
      getCurrentPlayerId().then((id) => setIsLoggedIn(!!id));
    });
  }, []);

  // Refs, not state — these update on every scroll frame and only ever feed
  // a single derived boolean (below), so there's no reason to re-render on
  // every one of them individually.
  const viewportHeightRef = useRef(0);
  const scrollYRef = useRef(0);
  const statsSectionYRef = useRef<number | null>(null);
  const [statsTriggered, setStatsTriggered] = useState(false);

  const checkStatsVisible = () => {
    const sectionY = statsSectionYRef.current;
    if (sectionY == null || viewportHeightRef.current === 0) return;
    // Fires once the top of the stats band is ~60px into the viewport.
    if (scrollYRef.current + viewportHeightRef.current > sectionY + 60)
      setStatsTriggered(true);
  };

  const onRootLayout = (e: LayoutChangeEvent) => {
    viewportHeightRef.current = e.nativeEvent.layout.height;
    checkStatsVisible();
  };
  const onStatsLayout = (e: LayoutChangeEvent) => {
    statsSectionYRef.current = e.nativeEvent.layout.y;
    checkStatsVisible();
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollYRef.current = e.nativeEvent.contentOffset.y;
    checkStatsVisible();
  };

  // Fixed, not live: how many players in my USTA section were already using
  // MatchMind before it even had real accounts (back when everything just
  // lived in local browser storage, with no server to count anyone). True,
  // but it can't come from a database query — there's nothing to query —
  // so it's a constant, not a growing tracker.
  const animatedEarlyUsers = useCountUp(100, statsTriggered);

  // Live count of matches logged across everyone, via the security-definer
  // site_stats() RPC (see supabase/schema.sql) since normal RLS scopes every
  // other query to one player's own data.
  const [matchCount, setMatchCount] = useState(0);
  useEffect(() => {
    supabase.rpc('site_stats').then(({ data, error }) => {
      const row = !error && data ? data[0] : null;
      if (row) setMatchCount(Number(row.matchCount) || 0);
    });
  }, []);
  const animatedMatches = useCountUp(matchCount, statsTriggered);

  const goToApp = () => router.push('/home');
  const goToSignup = () => router.push('/login?mode=signup');
  const goToLogin = () => router.push('/login');

  // Real screenshots (seeded with realistic sample data, not a live
  // account) — proof these are actual screens, not just marketing copy.
  // Fixed width/height per image (from each PNG's real pixel size) rather
  // than `aspectRatio` — that style doesn't reliably resolve a height on
  // web once it's nested a couple of flex levels deep, and left each image
  // collapsed to 0 height with a tall blank gap in its card instead.
  const steps = [
    {
      icon: <Ionicons name="create-outline" size={22} color={theme.primary} />,
      title: 'Log it',
      body: 'Type it out or just talk — the score, your opponent, and how you played.',
      image: require('@/assets/images/landing/how-it-works-log.png'),
      imageHeight: 184,
    },
    {
      icon: <Ionicons name="eye-outline" size={22} color={theme.primary} />,
      title: 'Scout it',
      body: "Note what you noticed about their game while it's still fresh.",
      image: require('@/assets/images/landing/how-it-works-scout.png'),
      imageHeight: 247,
    },
    {
      icon: <Ionicons name="sparkles-outline" size={22} color={theme.primary} />,
      title: 'Get your plan',
      body: 'AI turns your notes into a specific practice plan for next time.',
      image: require('@/assets/images/landing/how-it-works-plan.png'),
      imageHeight: 144,
    },
  ];

  const solutions = [
    {
      icon: <Ionicons name="mic-outline" size={22} color={theme.primary} />,
      title: 'Type it or speak it',
      body: 'Log a match by typing it out or just talking — no notebook, no excuse to put it off.',
    },
    {
      icon: <Ionicons name="cloud-outline" size={22} color={theme.primary} />,
      title: 'Access anywhere, anytime',
      body: 'Saved to your account, not a notebook you can lose, forget at home, or never open again.',
    },
    {
      icon: (
        <MaterialCommunityIcons name="brain" size={22} color={theme.primary} />
      ),
      title: 'AI-generated strategies & tips',
      body: 'Real, specific tactics generated from your actual matches and playstyle — not generic advice.',
    },
    {
      icon: <Ionicons name="flash-outline" size={22} color={theme.primary} />,
      title: 'Minutes, not a chore',
      body: 'Finish logging a full match in just a couple of minutes.',
    },
  ];

  const installSteps = [
    {
      icon: <Ionicons name="share-outline" size={20} color={theme.primary} />,
      text: 'Tap the Share icon in Safari (the square with an arrow pointing up).',
    },
    {
      icon: <Ionicons name="add-circle-outline" size={20} color={theme.primary} />,
      text: 'Scroll down and tap "Add to Home Screen".',
    },
    {
      icon: <Ionicons name="checkmark-circle-outline" size={20} color={theme.primary} />,
      text: 'Tap "Add" in the top right — MatchMind now opens full-screen, just like an app.',
    },
  ];

  return (
    <>
      <Head>
        <title>MatchMind Tennis — Match journal &amp; AI practice plans</title>
        <meta
          name="description"
          content="MatchMind is a tennis match journal for junior players: log matches by typing or talking, scout opponents, and get AI game plans built from your own playstyle and match history."
        />
        {/* One canonical address (www) so Google doesn't split ranking
            between matchmindtennis.com and www.matchmindtennis.com. */}
        <link rel="canonical" href={SITE_URL} />
        {/* Link previews (iMessage, Instagram, Discord, etc.). */}
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="MatchMind" />
        <meta property="og:url" content={SITE_URL} />
        <meta property="og:title" content="MatchMind Tennis — Match journal & AI practice plans" />
        <meta
          property="og:description"
          content="Log your tennis matches, scout your opponents, and get AI game plans for your next match."
        />
        <meta property="og:image" content={`${SITE_URL}apple-touch-icon.png`} />
        <meta name="twitter:card" content="summary" />
        {/* Structured data: tells Google the site's name is "MatchMind"
            (used for the site name shown in results) and what it is. */}
        <script type="application/ld+json">{STRUCTURED_DATA}</script>
      </Head>
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: theme.background }]}
        onLayout={onRootLayout}
      >
        <ScrollView onScroll={onScroll} scrollEventThrottle={16}>
          {/* Hero */}
          <ThemedView
            style={[
              styles.band,
              styles.heroBand,
              { backgroundColor: theme.primary },
            ]}
          >
            <ThemedView style={styles.topNav}>
              <ThemedView style={styles.topNavBrand}>
                <Logo size={30} />
                <Wordmark size={20} />
              </ThemedView>
              <Pressable
                style={[
                  styles.topNavButton,
                  { borderColor: theme.primaryText },
                ]}
                onPress={isLoggedIn ? goToApp : goToLogin}
              >
                <ThemedText
                  type="smallBold"
                  style={{ color: theme.primaryText }}
                >
                  {isLoggedIn ? 'Go to your matches' : 'Log in'}
                </ThemedText>
              </Pressable>
            </ThemedView>

            <ThemedView style={styles.heroInner}>
              <ThemedText
                style={[
                  styles.heroHeadline,
                  wide && styles.heroHeadlineWide,
                  { color: theme.primaryText },
                ]}
              >
                Mind Over Match.
              </ThemedText>
              <ThemedText
                style={[
                  styles.heroTagline,
                  wide && styles.heroTaglineWide,
                  { color: theme.primaryText },
                ]}
              >
                Turn every tennis match into a smarter{' '}
                <ThemedText
                  style={[
                    styles.heroTaglineAccent,
                    wide && styles.heroTaglineAccentWide,
                    { color: theme.accent },
                  ]}
                >
                  practice plan.
                </ThemedText>
              </ThemedText>
              <ThemedText
                style={[
                  styles.heroSubhead,
                  wide && styles.heroSubheadWide,
                  { color: theme.primaryText },
                ]}
              >
                MatchMind helps tennis players record their matches, understand
                their performance, and use AI-powered insights to discover
                patterns in their game.
              </ThemedText>
              <ThemedView style={styles.heroButtons}>
                {isLoggedIn ? (
                  <Button
                    label="Go to your matches"
                    icon="arrow-forward-circle-outline"
                    iconPosition="right"
                    variant="accent"
                    size="large"
                    onPress={goToApp}
                  />
                ) : (
                  <>
                    <Button
                      label="Get started — it's free"
                      icon="arrow-forward-circle-outline"
                      iconPosition="right"
                      variant="accent"
                      size="large"
                      onPress={goToSignup}
                    />
                    <ThemedText
                      type="linkPrimary"
                      style={[styles.signInLink, { color: theme.primaryText }]}
                      onPress={goToLogin}
                    >
                      Already have an account? Sign in
                    </ThemedText>
                  </>
                )}
              </ThemedView>
            </ThemedView>
          </ThemedView>

          {/* Stats */}
          <ThemedView
            style={[styles.band, { backgroundColor: theme.background }]}
            onLayout={onStatsLayout}
          >
            <ThemedView style={styles.statsRow}>
              <ThemedView style={styles.statItem}>
                <ThemedText
                  style={[styles.statNumber, wide && styles.statNumberWide, { color: theme.primary }]}
                >
                  {animatedEarlyUsers.toLocaleString()}+
                </ThemedText>
                <ThemedText
                  type="small"
                  themeColor="textSecondary"
                  style={[styles.statLabel, wide && styles.statLabelWide]}
                >
                  players using this
                </ThemedText>
              </ThemedView>
              {/* A small matches-logged number next to a healthy player count
                reads as "people sign up and don't come back" — only worth
                showing once it's big enough to read as real usage. */}
              {matchCount >= MATCHES_STAT_THRESHOLD ? (
                <ThemedView style={styles.statItem}>
                  <ThemedText
                    style={[styles.statNumber, wide && styles.statNumberWide, { color: theme.primary }]}
                  >
                    {animatedMatches.toLocaleString()}
                  </ThemedText>
                  <ThemedText
                    type="small"
                    themeColor="textSecondary"
                    style={[styles.statLabel, wide && styles.statLabelWide]}
                  >
                    matches logged so far
                  </ThemedText>
                </ThemedView>
              ) : null}
            </ThemedView>
          </ThemedView>

          {/* My Story */}
          <ThemedView
            style={[styles.band, { backgroundColor: theme.background }]}
          >
            <ThemedView style={[styles.storyInner, styles.storyRow]}>
              <ThemedView style={styles.storyText}>
                <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                  My Story
                </ThemedText>

                <ThemedText style={styles.storyPara}>
                  My mom used to make me write in a tennis journal after every
                  match. I felt tired and unmotivated — the last thing I wanted to
                  do right after playing was sit down and write about it. And even
                  when I did, no one actually analyzed the match: it just sat in a
                  notebook, easy to forget, with no way to go back and review it
                  later.
                </ThemedText>

                <ThemedText style={styles.storyPara}>
                  So I built MatchMind.
                </ThemedText>
              </ThemedView>

              <Card
                interactive
                style={[
                  styles.quoteCard,
                  { backgroundColor: theme.backgroundSelected, borderColor: theme.backgroundSelected },
                ]}
              >
                <Ionicons name="chatbox-ellipses-outline" size={30} color={theme.primary} />
                <ThemedText style={[styles.quoteText, { color: theme.primary }]}>
                  For tennis players who want to actually improve their matches —
                  not just log a score and move on.
                </ThemedText>
                <ThemedText type="smallBold" style={styles.storyEmphasis}>
                  Your match. Your data. Your next improvement.
                </ThemedText>
              </Card>
            </ThemedView>
          </ThemedView>

          {/* From Tennis Player to Student Developer */}
          <ThemedView style={[styles.band, { backgroundColor: theme.primary }]}>
            <ThemedView style={[styles.storyInner, styles.devSection]}>
              <ThemedView style={styles.devIntro}>
                {/* Profile header: badge + big name + role, so who built
                    this is the first thing you read in the section. */}
                <ThemedView style={styles.devProfile}>
                  <ThemedView
                    style={[
                      styles.devAvatar,
                      wide && styles.devAvatarWide,
                      { backgroundColor: theme.accent, borderColor: 'rgba(255,255,255,0.25)' },
                    ]}
                  >
                    <Ionicons name="tennisball" size={wide ? 52 : 40} color={theme.primary} />
                  </ThemedView>
                  <ThemedView style={styles.devProfileText}>
                    <ThemedText
                      type="smallBold"
                      style={[styles.devEyebrow, { color: theme.primaryText }]}
                    >
                      THE DEVELOPER
                    </ThemedText>
                    <ThemedText
                      style={[styles.devName, wide && styles.devNameWide, { color: theme.accent }]}
                    >
                      Joshua Hsu
                    </ThemedText>
                    <ThemedText style={[styles.devRole, { color: theme.primaryText }]}>
                      Junior tennis player · Student developer
                    </ThemedText>
                  </ThemedView>
                </ThemedView>
                <ThemedView style={[styles.devDivider, { backgroundColor: 'rgba(255,255,255,0.18)' }]} />
                <ThemedText
                  style={[styles.devHeading, wide && styles.devHeadingWide, { color: theme.primaryText }]}
                >
                  From Tennis Player to Student Developer
                </ThemedText>
                <ThemedText style={[styles.devBio, { color: theme.primaryText }]}>
                  I started MatchMind because I wanted to solve a problem I
                  experienced myself as a junior competitive tennis player. What
                  began as an idea to make match journaling easier became an
                  opportunity to explore software development, artificial
                  intelligence, and sports analytics.
                </ThemedText>
                <ThemedText style={[styles.devBio, { color: theme.primaryText }]}>
                  Through this project, I learned how to turn a real-world problem
                  into a working technology product. I designed and developed
                  MatchMind, experimented with AI-assisted development, and brought
                  the application from an idea to a published website.
                </ThemedText>
                <ThemedText
                  style={[styles.devBio, styles.devGoal, { color: theme.accent }]}
                >
                  My goal is to help junior players learn from every match,
                  understand their opponents better, and make their practice more
                  meaningful.
                </ThemedText>
              </ThemedView>

              <ThemedView style={styles.devFacts}>
                {[
                  {
                    icon: 'tennisball-outline' as const,
                    title: 'Tennis experience',
                    body: 'Built by a junior competitive player, around the problems that come up after real matches.',
                  },
                  {
                    icon: 'code-slash-outline' as const,
                    title: 'Computer science & technology',
                    body: 'Software development, AI, and sports analytics — learned by building a real product.',
                  },
                  {
                    icon: 'bulb-outline' as const,
                    title: 'Entrepreneurship & problem-solving',
                    body: 'Taken from a personal frustration to an idea to a published website that players use.',
                  },
                ].map((fact) => (
                  <Card
                    key={fact.title}
                    interactive
                    style={[
                      styles.devFactCard,
                      {
                        backgroundColor: 'rgba(255,255,255,0.08)',
                        borderColor: 'rgba(255,255,255,0.18)',
                      },
                    ]}
                  >
                    <Ionicons name={fact.icon} size={26} color={theme.accent} />
                    <ThemedText style={[styles.cardTitle, { color: theme.primaryText }]}>
                      {fact.title}
                    </ThemedText>
                    <ThemedText style={[styles.cardBody, { color: theme.primaryText, opacity: 0.85 }]}>
                      {fact.body}
                    </ThemedText>
                  </Card>
                ))}
              </ThemedView>
            </ThemedView>
          </ThemedView>

          {/* Before / After */}
          <ThemedView
            style={[styles.band, { backgroundColor: theme.backgroundSelected }]}
          >
            <ThemedView style={styles.howInner}>
              <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                From notebook to insight
              </ThemedText>
              <ThemedText style={styles.storyPara}>
                This is a real page from my old paper journal, and the exact
                same match logged in MatchMind today.
              </ThemedText>
              <ThemedView style={styles.beforeAfterRow}>
                <ThemedView style={styles.beforeAfterItem}>
                  <ThemedText
                    type="smallBold"
                    themeColor="textSecondary"
                    style={styles.beforeAfterLabel}
                  >
                    BEFORE
                  </ThemedText>
                  <Image
                    source={require('../../assets/images/journal-before.jpg')}
                    style={[styles.beforeAfterImage, beforeAfterSize, { borderColor: theme.border }]}
                    resizeMode="contain"
                  />
                </ThemedView>
                <ThemedView style={styles.beforeAfterItem}>
                  <ThemedText
                    type="smallBold"
                    themeColor="textSecondary"
                    style={styles.beforeAfterLabel}
                  >
                    AFTER
                  </ThemedText>
                  <Image
                    source={require('../../assets/images/journal-after.png')}
                    style={[styles.beforeAfterImage, beforeAfterSize, { borderColor: theme.border }]}
                    resizeMode="contain"
                  />
                </ThemedView>
              </ThemedView>
            </ThemedView>
          </ThemedView>

          {/* How it works */}
          <ThemedView style={[styles.band, { backgroundColor: theme.background }]}>
            <ThemedView style={styles.howInner}>
              <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                How it works
              </ThemedText>
              <ThemedView style={styles.stepsRow}>
                {steps.map((step, i) => (
                  <Card
                    interactive
                    key={step.title}
                    style={[
                      styles.howStepCard,
                      { backgroundColor: theme.backgroundElement, borderColor: theme.border },
                    ]}
                  >
                    <ThemedView style={styles.stepNumberRow}>
                      <ThemedView style={[styles.stepNumber, { backgroundColor: theme.primary }]}>
                        <ThemedText style={[styles.stepNumberText, { color: theme.primaryText }]}>
                          {i + 1}
                        </ThemedText>
                      </ThemedView>
                      {step.icon}
                    </ThemedView>
                    <ThemedText style={styles.cardTitle}>{step.title}</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.cardBody}>
                      {step.body}
                    </ThemedText>
                    <ZoomableImage
                      source={step.image}
                      style={[styles.stepImage, { height: step.imageHeight }]}
                    />
                  </Card>
                ))}
              </ThemedView>
            </ThemedView>
          </ThemedView>

          {/* Sample Match Insight — fictional, clearly labeled demo */}
          <ThemedView
            style={[styles.band, { backgroundColor: theme.backgroundSelected }]}
          >
            <ThemedView style={styles.howInner}>
              <ThemedView style={styles.sampleHeader}>
                <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                  Sample Match Insight
                </ThemedText>
                <ThemedView style={[styles.sampleBadge, { borderColor: theme.primary }]}>
                  <Ionicons name="flask-outline" size={16} color={theme.primary} />
                  <ThemedText type="smallBold" style={{ color: theme.primary }}>
                    Illustrative example
                  </ThemedText>
                </ThemedView>
              </ThemedView>
              <ThemedText style={styles.storyPara}>
                A fictional demonstration of the kind of insight MatchMind gives you
                from your own match history. Not a real player or real data.
              </ThemedText>

              <Card
                interactive
                style={[
                  styles.sampleCard,
                  { backgroundColor: theme.background, borderColor: theme.border },
                ]}
              >
                <ThemedView style={[styles.sampleTop, { borderColor: theme.border }]}>
                  <ThemedView style={[styles.sampleAvatar, { backgroundColor: theme.primary }]}>
                    <ThemedText style={[styles.sampleAvatarText, { color: theme.primaryText }]}>
                      A
                    </ThemedText>
                  </ThemedView>
                  <ThemedView style={{ flex: 1 }}>
                    <ThemedText style={styles.cardTitle}>Opponent: Player A</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.cardBody}>
                      Based on previous match history
                    </ThemedText>
                  </ThemedView>
                </ThemedView>

                <ThemedView style={styles.sampleColumns}>
                  {[
                    {
                      icon: 'eye-outline' as const,
                      title: 'Observed pattern',
                      items: [
                        'Opponent consistently returns deep cross-court shots.',
                        'Player struggles when rallies become extended.',
                      ],
                    },
                    {
                      icon: 'sparkles-outline' as const,
                      title: 'Suggested practice focus',
                      items: [
                        'Improve patience during baseline rallies.',
                        'Practice constructing points before attempting winners.',
                        'Review movement and shot selection under pressure.',
                      ],
                    },
                  ].map((col) => (
                    <ThemedView key={col.title} style={styles.sampleColumn}>
                      <ThemedView style={styles.cardHeaderRow}>
                        <Ionicons name={col.icon} size={22} color={theme.primary} />
                        <ThemedText style={[styles.cardTitle, { color: theme.primary, marginLeft: Spacing.one }]}>
                          {col.title}
                        </ThemedText>
                      </ThemedView>
                      {col.items.map((item) => (
                        <ThemedView key={item} style={styles.sampleItem}>
                          <ThemedView style={[styles.sampleDot, { backgroundColor: theme.primary }]} />
                          <ThemedText style={[styles.cardBody, { flex: 1 }]}>{item}</ThemedText>
                        </ThemedView>
                      ))}
                    </ThemedView>
                  ))}
                </ThemedView>
              </Card>
            </ThemedView>
          </ThemedView>


          {/* Solutions */}
          <ThemedView
            style={[styles.band, { backgroundColor: theme.background }]}
          >
            <ThemedView style={styles.howInner}>
              <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                Solutions
              </ThemedText>
              <ThemedView style={styles.stepsRow}>
                {solutions.map((solution) => (
                  <Card
                    interactive
                    key={solution.title}
                    style={[
                      styles.stepCard,
                      {
                        backgroundColor: theme.backgroundElement,
                        borderColor: theme.border,
                      },
                    ]}
                  >
                    <ThemedView style={styles.cardHeaderRow}>
                      {solution.icon}
                    </ThemedView>
                    <ThemedText style={styles.cardTitle}>{solution.title}</ThemedText>
                    <ThemedText themeColor="textSecondary" style={styles.cardBody}>
                      {solution.body}
                    </ThemedText>
                  </Card>
                ))}
              </ThemedView>
            </ThemedView>
          </ThemedView>

          {/* Install as an app */}
          <ThemedView style={[styles.band, { backgroundColor: theme.backgroundSelected }]}>
            <ThemedView style={styles.storyInner}>
              <ThemedText type="title" style={[styles.sectionTitle, wide && styles.sectionTitleWide]}>
                Add it to your home screen
              </ThemedText>
              <ThemedText style={styles.storyPara}>
                On iPhone, MatchMind can sit right on your home screen like a real app — no App
                Store needed.
              </ThemedText>
              <Card style={styles.installCard}>
                {installSteps.map((step, i) => (
                  <ThemedView
                    key={step.text}
                    style={[styles.installRow, i > 0 && styles.installRowSpacing]}
                  >
                    <ThemedView style={[styles.stepNumber, { backgroundColor: theme.primary }]}>
                      <ThemedText style={[styles.stepNumberText, { color: theme.primaryText }]}>
                        {i + 1}
                      </ThemedText>
                    </ThemedView>
                    {step.icon}
                    <ThemedText style={styles.installText}>{step.text}</ThemedText>
                  </ThemedView>
                ))}
              </Card>
            </ThemedView>
          </ThemedView>

          {/* Final CTA */}
          <ThemedView
            style={[
              styles.band,
              styles.finalCtaBand,
              { backgroundColor: theme.primary },
            ]}
          >
            <ThemedView style={[styles.storyInner, styles.finalCtaInner]}>
              <ThemedText
                type="title"
                style={[
                  styles.finalCtaHeadline,
                  wide && styles.finalCtaHeadlineWide,
                  { color: theme.primaryText },
                ]}
              >
                {isLoggedIn
                  ? 'Ready to log your next match?'
                  : "Ready to actually keep a journal you'll use?"}
              </ThemedText>
              <Button
                label={
                  isLoggedIn ? 'Go to your matches' : "Get started — it's free"
                }
                icon="arrow-forward-circle-outline"
                iconPosition="right"
                variant="accent"
                size="large"
                onPress={isLoggedIn ? goToApp : goToSignup}
              />
            </ThemedView>
          </ThemedView>

          <ThemedView style={{ backgroundColor: theme.background }}>
            <Copyright showCredit />
          </ThemedView>
        </ScrollView>
      </SafeAreaView>
    </>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  band: { width: '100%', alignItems: 'center' },
  heroBand: { paddingBottom: Spacing.six },
  topNav: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
  },
  topNavBrand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  topNavButton: {
    borderWidth: 1.5,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  heroInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.four,
  },
  // The one "cool font" moment in the hero — Instrument Serif Italic, the
  // same accent face used for "practice plan." below, just bigger and as
  // the headline itself rather than one word inside it.
  heroHeadline: {
    textAlign: 'center',
    fontFamily: BrandFonts.serifItalic,
    fontSize: 52,
    lineHeight: 58,
  },
  heroHeadlineWide: { fontSize: 88, lineHeight: 96 },
  heroTagline: {
    textAlign: 'center',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 21,
    lineHeight: 29,
    maxWidth: 720,
  },
  heroTaglineWide: { fontSize: 30, lineHeight: 40, maxWidth: 900 },
  heroTaglineAccent: {
    fontFamily: BrandFonts.serifItalic,
    fontSize: 24,
  },
  heroTaglineAccentWide: { fontSize: 36 },
  heroSubhead: {
    textAlign: 'center',
    fontSize: 18,
    lineHeight: 27,
    opacity: 0.95,
    maxWidth: 680,
  },
  heroSubheadWide: { fontSize: 21, lineHeight: 32 },
  heroButtons: {
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  signInLink: { textDecorationLine: 'underline', opacity: 0.9 },
  statsRow: {
    width: '100%',
    maxWidth: MaxContentWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: Spacing.six,
  },
  statItem: { alignItems: 'center', minWidth: 160, gap: Spacing.one },
  statNumber: {
    fontFamily: BrandFonts.displayExtraBold,
    fontSize: 48,
    lineHeight: 54,
  },
  statNumberWide: { fontSize: 76, lineHeight: 84 },
  statLabel: { textAlign: 'center' },
  statLabelWide: { fontSize: 19, lineHeight: 26 },
  // My Story, Before/After, Solutions and the Final CTA all share this same
  // container (width + padding) so their left edges and heading positions
  // line up with each other when scrolling down the page.
  storyInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: 18,
  },
  sectionTitle: { fontSize: 30, lineHeight: 36 },
  sectionTitleWide: { fontSize: 44, lineHeight: 52 },
  storyPara: { fontSize: 18, lineHeight: 29, maxWidth: 760 },
  storyEmphasis: { fontSize: 19 },
  // Story text on the left, quote card on the right; wraps to stacked on
  // narrow screens.
  storyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.five,
  },
  storyText: { flexGrow: 3, flexShrink: 1, flexBasis: 420, gap: 18 },
  quoteCard: {
    flexGrow: 2,
    flexShrink: 1,
    flexBasis: 320,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  quoteText: {
    fontFamily: BrandFonts.serifItalic,
    fontSize: 28,
    lineHeight: 36,
  },
  // Intro on the left, three fact cards on the right; stacks on phones.
  devSection: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.five,
    paddingVertical: Spacing.six,
  },
  devIntro: { flexGrow: 1, flexShrink: 1, flexBasis: 380, gap: Spacing.two },
  devFacts: { flexGrow: 1, flexShrink: 1, flexBasis: 380, gap: Spacing.three },
  devFactCard: { padding: Spacing.three, gap: Spacing.one },
  devProfile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  devProfileText: { flexShrink: 1, gap: 2 },
  devAvatar: {
    width: 80,
    height: 80,
    borderRadius: Radius.pill,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  devAvatarWide: { width: 108, height: 108 },
  devEyebrow: { letterSpacing: 2, fontSize: 13, opacity: 0.75 },
  devName: { fontFamily: BrandFonts.displayExtraBold, fontSize: 36, lineHeight: 42 },
  devNameWide: { fontSize: 64, lineHeight: 70 },
  devDivider: { height: 1, alignSelf: 'stretch', marginVertical: Spacing.two },
  devHeading: { fontFamily: BrandFonts.displayBold, fontSize: 26, lineHeight: 32 },
  devHeadingWide: { fontSize: 32, lineHeight: 40 },
  devGoal: { fontFamily: BrandFonts.bodyBold, opacity: 1 },
  sampleHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.three,
  },
  sampleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.half,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
  },
  sampleCard: { padding: Spacing.four, gap: Spacing.three, marginTop: Spacing.two },
  sampleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingBottom: Spacing.three,
    borderBottomWidth: 1,
  },
  sampleAvatar: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleAvatarText: { fontFamily: BrandFonts.displayExtraBold, fontSize: 22 },
  sampleColumns: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.five },
  sampleColumn: { flexGrow: 1, flexShrink: 1, flexBasis: 320, gap: Spacing.two },
  sampleItem: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  sampleDot: { width: 8, height: 8, borderRadius: 4, marginTop: 9 },
  devRole: { fontFamily: BrandFonts.bodyBold, fontSize: 19, opacity: 0.9 },
  devBio: { fontSize: 18, lineHeight: 29, opacity: 0.92, maxWidth: 560 },
  cardTitle: { fontFamily: BrandFonts.bodyBold, fontSize: 20, lineHeight: 27 },
  cardBody: { fontSize: 17, lineHeight: 26 },
  howInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.five,
    gap: 18,
  },
  beforeAfterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: Spacing.four,
    marginTop: Spacing.two,
  },
  beforeAfterItem: { alignItems: 'center', gap: Spacing.two },
  beforeAfterLabel: { letterSpacing: 1.5 },
  // Both source images are cropped/padded to the same 2781x3350-equivalent
  // aspect ratio (see assets/images/journal-before.jpg, journal-after.png),
  // so both boxes below are deliberately the exact same size.
  beforeAfterImage: {
    borderRadius: Radius.large,
    borderWidth: 1,
  },
  stepsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.three },
  // No maxWidth: cards grow to fill the whole row instead of leaving a gap
  // on the right.
  stepCard: { flexGrow: 1, flexBasis: 220, gap: Spacing.one, padding: Spacing.four },
  howStepCard: { flexGrow: 1, flexBasis: 280, gap: Spacing.one },
  stepNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.half,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: { fontFamily: BrandFonts.bodyBold, fontSize: 13 },
  stepImage: {
    width: '100%',
    borderRadius: Radius.medium,
    marginTop: Spacing.two,
  },
  installCard: { marginTop: Spacing.two },
  installRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  installRowSpacing: { marginTop: Spacing.three },
  installText: { flex: 1, fontSize: 18, lineHeight: 26 },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center' },
  finalCtaBand: { paddingTop: Spacing.five, paddingBottom: Spacing.five },
  finalCtaInner: { alignItems: 'center' },
  finalCtaHeadline: {
    textAlign: 'center',
    fontSize: 30,
    lineHeight: 36,
    marginBottom: Spacing.two,
  },
  finalCtaHeadlineWide: { fontSize: 48, lineHeight: 56 },
});
