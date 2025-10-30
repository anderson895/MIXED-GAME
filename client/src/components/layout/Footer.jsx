import { Link } from 'react-router-dom';
import { Gamepad2, Heart, Github, Twitter, Facebook } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  const { t } = useLanguage();

  const footerLinks = {
    games: [
      { name: t('tumbangPreso'), href: '/games/tumbang-preso' },
      { name: t('patintero'), href: '/games/patintero' },
      { name: t('luksongBaka'), href: '/games/luksong-baka' },
    ],
    community: [
      { name: t('leaderboardText'), href: '/leaderboard' },
      { name: t('eventsText'), href: '/events' },
      { name: t('communityText'), href: '/community' },
    ],
    support: [
      { name: t('helpCenterText'), href: '/help' },
      { name: t('contactUsText'), href: '/contact' },
      { name: t('privacyPolicyText'), href: '/privacy' },
      { name: t('termsOfServiceText'), href: '/terms' },
    ],
  };

  const socialLinks = [
    { name: 'GitHub', href: 'https://github.com', icon: Github },
    { name: 'Twitter', href: 'https://twitter.com', icon: Twitter },
    { name: 'Facebook', href: 'https://facebook.com', icon: Facebook },
  ];

  return (
    <footer className="bg-gray-900 text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand Section */}
          <div className="lg:col-span-2">
            <Link to="/" className="flex items-center space-x-2 mb-4">
              <div className=" p-2 rounded-lg">
                <img src="/logo.png" alt="" className='w-8' />
              </div>
              <span className="text-xl font-bold">Sari-Saring Laro</span>
            </Link>
            <p className="text-gray-300 mb-6 max-w-md">
              {t('footerDescription')}
            </p>
            <div className="flex items-center space-x-2 text-sm text-gray-400">
              <span>{t('madeWith')}</span>
              <Heart className="h-4 w-4 text-red-500" />
              <span>{t('inPhilippines')}</span>
            </div>
          </div>

          {/* Games */}
          <div>
            <h3 className="text-lg font-semibold mb-4">{t('gamesLink')}</h3>
            <ul className="space-y-2">
              {footerLinks.games.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-gray-300 hover:text-white transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Community */}
          <div>
            <h3 className="text-lg font-semibold mb-4">{t('community')}</h3>
            <ul className="space-y-2">
              {footerLinks.community.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-gray-300 hover:text-white transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="text-lg font-semibold mb-4">{t('support')}</h3>
            <ul className="space-y-2">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link
                    to={link.href}
                    className="text-gray-300 hover:text-white transition-colors duration-200"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="border-t border-gray-800 mt-8 pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center">
            <div className="text-gray-400 text-sm mb-4 md:mb-0">
              © {currentYear} Sari-Saring Laro. {t('allRightsReserved')}.
            </div>
            
            {/* Social Links */}
            <div className="flex items-center space-x-4">
              {socialLinks.map((social) => {
                const Icon = social.icon;
                return (
                  <a
                    key={social.name}
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-gray-400 hover:text-white transition-colors duration-200"
                    aria-label={social.name}
                  >
                    <Icon className="h-5 w-5" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
