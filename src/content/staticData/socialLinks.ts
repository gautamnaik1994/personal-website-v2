import { type SocialLink } from '@/types';

export const emailID = `gautamnaik1994@gmail.com`;

const socialLinks: SocialLink[] = [
  {
    key: `GitHub`,
    value: `https://github.com/gautamnaik1994`,
    iconClassName: `github`,
  },
  {
    key: `Streamlit`,
    value: `https://share.streamlit.io/user/gautamnaik1994`,
    iconClassName: `streamlit`,
  },

  {
    key: `LinkedIn`,
    value: `https://www.linkedin.com/in/gautamnaik1994/`,
    iconClassName: `linkedin`,
  },
  {
    key: `Stack Overflow`,
    value: `https://stackoverflow.com/users/2376317/gautam-naik?tab=profile`,
    iconClassName: `stack-overflow-color`,
  },
];

const socialLinksMap: Record<string, string> = socialLinks.reduce(
  (acc, link) => {
    acc[link.key] = link.value;
    return acc;
  },
  {} as Record<string, string>
);

export { socialLinksMap };

export default socialLinks;
