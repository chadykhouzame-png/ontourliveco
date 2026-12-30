/// <reference types="npm:@types/react@18.3.1" />
import * as React from 'npm:react@18.3.1'
import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Link,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  recipientRole?: 'artist' | 'venue'
  recipientName?: string
  artistName?: string
  venueName?: string
  formattedDate?: string
  timeRange?: string
  fullDay?: boolean
  agreedAmount?: number | null
  dashboardUrl?: string
}

const money = new Intl.NumberFormat('en-AU', {
  style: 'currency',
  currency: 'AUD',
  maximumFractionDigits: 0,
})

const Email = ({
  recipientRole = 'artist',
  recipientName,
  artistName = 'Your artist',
  venueName = 'Your venue',
  formattedDate = 'Date to be confirmed',
  timeRange = 'Time to be confirmed',
  fullDay = false,
  agreedAmount,
  dashboardUrl = 'https://app.ontourlive.co',
}: Props) => {
  const isArtist = recipientRole === 'artist'
  const greeting = recipientName ? `Hi ${recipientName},` : 'Hi there,'

  return (
    <Html lang="en" dir="ltr">
      <Head />
      <Preview>{`Booking confirmed for ${formattedDate}. It is now on your calendar.`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <Section style={brandHeader}>
            <Text style={wordmark}><strong>ontour</strong>live</Text>
            <Text style={brandSub}>ARTISTS × VENUES</Text>
          </Section>

          <Section style={card}>
            <Text style={badge}>BOOKING CONFIRMED</Text>
            <Heading style={h1}>It’s on your calendar.</Heading>
            <Text style={lede}>{greeting}</Text>
            <Text style={lede}>
              {isArtist
                ? `${venueName} has confirmed your booking. The details below are now on your artist calendar.`
                : `Your booking with ${artistName} is confirmed. The details below are now on your venue calendar.`}
            </Text>

            <Hr style={rule} />

            <Text style={label}>ARTIST</Text>
            <Text style={value}>{artistName}</Text>
            <Text style={label}>VENUE</Text>
            <Text style={value}>{venueName}</Text>
            <Text style={label}>DATE</Text>
            <Text style={value}>{formattedDate}</Text>
            <Text style={label}>TIME</Text>
            <Text style={value}>{timeRange}</Text>
            {fullDay ? (
              <Text style={note}>No start or end time was entered, so this booking reserves the full date.</Text>
            ) : null}
            {agreedAmount !== undefined && agreedAmount !== null ? (
              <>
                <Text style={label}>AGREED ARTIST FEE</Text>
                <Text style={amount}>{money.format(agreedAmount)}</Text>
                {!isArtist ? <Text style={note}>GST is added at checkout.</Text> : null}
              </>
            ) : null}

            <Button href={dashboardUrl} style={button}>Open my calendar</Button>
          </Section>

          <Text style={footer}>
            Questions? Contact <Link href="mailto:hello@ontour.live" style={link}>hello@ontour.live</Link>.
          </Text>
          <Text style={footer}>On Tour Live · Sydney first, built for everywhere.</Text>
        </Container>
      </Body>
    </Html>
  )
}

export const template = {
  component: Email,
  subject: (data: Record<string, any>) =>
    `Booking confirmed — ${data.artistName || 'Artist'} at ${data.venueName || 'Venue'}`,
  displayName: 'Booking accepted — calendar confirmation',
  previewData: {
    recipientRole: 'artist',
    recipientName: 'Mia',
    artistName: 'Mia Fontaine',
    venueName: 'The Standard Room',
    formattedDate: 'Saturday, 20 February 2027',
    timeRange: '8:00 pm – 11:00 pm',
    agreedAmount: 800,
    dashboardUrl: 'https://app.ontourlive.co/artist/dashboard',
  },
} satisfies TemplateEntry

const main = {
  backgroundColor: '#ffffff',
  fontFamily: "Inter, Arial, Helvetica, sans-serif",
  margin: 0,
  padding: '28px 0',
}
const container = { maxWidth: '560px', margin: '0 auto', padding: '0 16px' }
const brandHeader = { padding: '0 0 20px', textAlign: 'center' as const }
const wordmark = {
  color: '#0b0b10',
  fontFamily: 'Manrope, Arial, Helvetica, sans-serif',
  fontSize: '26px',
  letterSpacing: '-1.4px',
  margin: '0 0 6px',
}
const brandSub = {
  color: '#5450c9',
  fontSize: '10px',
  fontWeight: 700,
  letterSpacing: '2.4px',
  margin: 0,
}
const card = {
  backgroundColor: '#0b0b10',
  border: '1px solid #2a2a35',
  borderRadius: '16px',
  padding: '34px 30px',
}
const badge = {
  color: '#9be8ff',
  fontSize: '10px',
  fontWeight: 700,
  letterSpacing: '2px',
  margin: '0 0 16px',
}
const h1 = {
  color: '#f5f5f7',
  fontFamily: 'Manrope, Arial, Helvetica, sans-serif',
  fontSize: '30px',
  lineHeight: '37px',
  margin: '0 0 18px',
}
const lede = { color: '#c9c9d1', fontSize: '15px', lineHeight: '24px', margin: '0 0 10px' }
const rule = { borderColor: '#2a2a35', margin: '25px 0' }
const label = {
  color: '#9be8ff',
  fontSize: '10px',
  fontWeight: 700,
  letterSpacing: '1.5px',
  margin: '17px 0 4px',
}
const value = { color: '#f5f5f7', fontSize: '16px', lineHeight: '23px', margin: 0 }
const amount = { color: '#8172ff', fontSize: '23px', fontWeight: 700, margin: 0 }
const note = { color: '#c9c9d1', fontSize: '12px', lineHeight: '19px', margin: '6px 0 0' }
const button = {
  backgroundColor: '#8172ff',
  borderRadius: '8px',
  color: '#0b0b10',
  display: 'inline-block',
  fontSize: '15px',
  fontWeight: 700,
  margin: '28px 0 0',
  padding: '13px 24px',
  textDecoration: 'none',
}
const footer = { color: '#54545f', fontSize: '12px', lineHeight: '19px', margin: '18px 0 0', textAlign: 'center' as const }
const link = { color: '#5450c9', textDecoration: 'underline' }
