import React, { useState, useEffect, useRef } from 'react';
import VickyChat from './VickyChat';
import './App.css';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEnvelope, faGlobe, faCode, faRobot, faServer, faLayerGroup } from '@fortawesome/free-solid-svg-icons';
import { faLinkedin, faWhatsapp, faInstagram, faGithub } from '@fortawesome/free-brands-svg-icons';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const isImageValid = (img: HTMLImageElement | null): img is HTMLImageElement =>
  img !== null && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;

const PaintReveal = ({ colorSrc, bwSrc }: { colorSrc: string; bwSrc: string }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const bwImageRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const bwImg = new Image();
    bwImg.crossOrigin = "anonymous"; // Necessário para carregar de domínios externos
    bwImageRef.current = bwImg;

    let rafId: number | undefined;

    const initCanvas = () => {
      if (!isImageValid(bwImg)) return;
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      ctx.drawImage(bwImg, 0, 0, rect.width, rect.height);

      const fadeEffect = () => {
        const img = bwImageRef.current;
        if (!ctx || !isImageValid(img) || canvas.width === 0 || canvas.height === 0) {
          rafId = requestAnimationFrame(fadeEffect);
          return;
        }
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.04;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        ctx.restore();
        rafId = requestAnimationFrame(fadeEffect);
      };
      rafId = requestAnimationFrame(fadeEffect);
    };

    bwImg.onerror = () => {
      bwImageRef.current = null;
    };
    if (bwImg.complete && isImageValid(bwImg)) {
      initCanvas();
    } else {
      bwImg.onload = initCanvas;
    }
    bwImg.src = bwSrc;

    const handleMove = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = ('touches' in e) ? e.touches[0].clientX - rect.left : (e as MouseEvent).clientX - rect.left;
      const y = ('touches' in e) ? e.touches[0].clientY - rect.top : (e as MouseEvent).clientY - rect.top;

      ctx.save();
      ctx.globalCompositeOperation = 'destination-out'; // "Apaga" o P&B do canvas para revelar a cor embaixo
      ctx.beginPath();
      ctx.arc(x, y, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    canvas.addEventListener('mousemove', handleMove);
    canvas.addEventListener('touchmove', handleMove);

    return () => {
      if (rafId != null) cancelAnimationFrame(rafId);
      canvas.removeEventListener('mousemove', handleMove);
      canvas.removeEventListener('touchmove', handleMove);
      bwImageRef.current = null;
    };
  }, [bwSrc]);

  return (
    <div className="profile-circle" ref={containerRef}>
      <img src={colorSrc} alt="Vitor Gomes" className="base-img" />
      <canvas ref={canvasRef} className="reveal-canvas" />
    </div>
  );
};

const Typewriter = ({ text, delay = 100 }: { text: string; delay?: number }) => {
  const [currentText, setCurrentText] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    setCurrentText('');
    setCurrentIndex(0);
  }, [text]);

  useEffect(() => {
    if (currentIndex < text.length) {
      const timeout = setTimeout(() => {
        setCurrentText(prevText => prevText + text[currentIndex]);
        setCurrentIndex(prevIndex => prevIndex + 1);
      }, delay);
  
      return () => clearTimeout(timeout);
    }
  }, [currentIndex, delay, text]);

  return (
    <span className="typewriter">
      {currentText}
      <span className="typing-cursor">|</span>
    </span>
  );
};

const StepRevealText = ({ text, delay = 0 }: { text: string; delay?: number }) => {
  const [isVisible, setIsVisible] = useState(false);
  const elementRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const isMobile = window.innerWidth <= 768;
    
    if (isMobile) {
      // No mobile, usa IntersectionObserver para revelar no scroll
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              setIsVisible(true);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
      );

      if (elementRef.current) {
        observer.observe(elementRef.current);
      }

      return () => {
        if (elementRef.current) {
          observer.unobserve(elementRef.current);
        }
      };
    } else {
      // No desktop, usa timeout mas com delays reduzidos (60% mais rápido)
      const timeout = setTimeout(() => {
        setIsVisible(true);
      }, delay * 0.4);

      return () => clearTimeout(timeout);
    }
  }, [delay]);

  return (
    <span ref={elementRef} className={`step-reveal ${isVisible ? 'visible' : ''}`}>
      {text}
    </span>
  );
};

const ScrollRevealText = ({ text, className = "", isHeader = false }: { text: string; className?: string; isHeader?: boolean }) => {
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;

    const chars = el.querySelectorAll('.char');
    
    const animation = gsap.fromTo(chars, 
      { opacity: 0 },
      {
        opacity: 1,
        ease: "none",
        stagger: 0.03,
        scrollTrigger: {
          trigger: el,
          start: "top 80%", 
          end: "bottom 50%",
          scrub: true,
          once: false,
        }
      }
    );

    return () => {
      animation.kill();
      ScrollTrigger.getAll().forEach(st => {
        if (st.trigger === el) st.kill();
      });
    };
  }, [text, className]);

  const Tag = isHeader ? 'h2' : 'p';

  return (
    <Tag ref={textRef} className={`scroll-reveal-text ${className}`}>
      {text.split('').map((char, i) => {
        if (char === '\n') {
          return <br key={i} />;
        }
        return (
          <span key={i} className="char">
            {char === ' ' ? '\u00A0' : char}
          </span>
        );
      })}
    </Tag>
  );
};

function App() {
  const [loading, setLoading] = useState(true);
  const [isVisible, setIsVisible] = useState(true);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  
  // Função para detectar idioma do sistema
  const detectSystemLanguage = (): 'PT' | 'EN' | 'ES' => {
    // Verifica se há preferência salva no localStorage
    if (typeof window !== 'undefined') {
      const savedLanguage = localStorage.getItem('portfolio-language');
      if (savedLanguage && ['PT', 'EN', 'ES'].includes(savedLanguage)) {
        return savedLanguage as 'PT' | 'EN' | 'ES';
      }
      
      // Detecta idioma do navegador
      const browserLang = navigator.language || (navigator as any).userLanguage;
      const langCode = browserLang.toLowerCase();
      
      // Mapeia idiomas do navegador para os idiomas suportados
      if (langCode.startsWith('pt')) {
        return 'PT';
      } else if (langCode.startsWith('es')) {
        return 'ES';
      } else if (langCode.startsWith('en')) {
        return 'EN';
      }
    }
    
    // Fallback para português se não detectar nenhum dos suportados
    return 'PT';
  };
  
  const [language, setLanguage] = useState<'PT' | 'EN' | 'ES'>(() => detectSystemLanguage());
  const [langOpen, setLangOpen] = useState(false);
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number; type: 'bg' | 'drip' }[]>([]);

  const langRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const mouseStillTimer = useRef<NodeJS.Timeout | null>(null);
  const currentMousePos = useRef({ x: 0, y: 0 });

  // Fecha dropdowns ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangOpen(false);
      }
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Funções para gerenciar as ondas (ripples)
  const addRipple = (x: number, y: number, type: 'bg' | 'drip' = 'bg') => {
    const id = Date.now() + Math.random();
    setRipples(prev => [...prev, { id, x, y, type }]);
    
    // Remove a ripple após a animação (10s)
    setTimeout(() => {
      setRipples(prev => prev.filter(r => r.id !== id));
    }, 10000);
  };

  useEffect(() => {
    // Ripples agora aparecem apenas por interação (clique ou mouse parado)
    // Removemos o intervalo de ripples aleatórios no fundo
  }, []);

  // Escuta eventos para fechar dropdowns quando outros abrem
  useEffect(() => {
    const handleCloseHeaderDropdowns = () => {
      setLangOpen(false);
      setMenuOpen(false);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('closeHeaderDropdowns', handleCloseHeaderDropdowns);
      return () => {
        window.removeEventListener('closeHeaderDropdowns', handleCloseHeaderDropdowns);
      };
    }
  }, []);

  const translations = {
    PT: {
      greeting: "Olá. Eu sou o Vitor,",
      heroTitle1: "WEB DEVELOPER",
      heroTitle2: "DEVOPS",
      heroSubtitle: "& ESPECIALISTA EM IA",
      heroDesc: "Transformando processos em soluções digitais — desenvolvimento fullstack, automações inteligentes e infraestrutura robusta de ponta a ponta.",
      contactBtn: "FALE COMIGO",
      experience: "+ Experiência",
      expDesc: "Híbrida em Dev e Infra",
      cloud: "APIs & Cloud",
      cloudDesc: "RESTful & Linux/Windows",
      ia: "IA & LLMs",
      iaDesc: "Automações Inteligentes",
      tech: "Modern Tech",
      techDesc: "React, Node & Next.js",
      servicesHeaderTitle: "SERVIÇOS & ESPECIALIDADES",
      servicesHeaderDesc: "Soluções completas para elevar o nível do seu negócio digital.",
      servicesTitle1: "DESENVOLVIMENTO FULLSTACK",
      servicesDesc1: "Aplicações modernas e escaláveis com React, Node.js, Next.js e frameworks de ponta.",
      servicesTitle2: "IA & AUTOMAÇÕES",
      servicesDesc2: "Integração de LLMs e automação de fluxos corporativos utilizando Python e APIs de IA.",
      servicesTitle3: "INFRAESTRUTURA & CLOUD",
      servicesDesc3: "Implantação e manutenção em servidores Linux/Windows, garantindo estabilidade e segurança.",
      servicesTitle4: "SISTEMAS SOB MEDIDA",
      servicesDesc4: "Desenvolvimento de sistemas corporativos, plugins e temas WordPress personalizados.",
      trustedTitle: "HISTÓRICO & EXPERIÊNCIA",
      trustedDesc: "Participação em projetos estratégicos em empresas\nde médio e grande porte.",
      aboutTitle: "UNIÃO ENTRE DESENVOLVIMENTO,\nAUTOMAÇÃO E INFRAESTRUTURA",
      aboutHighlight: "Sou um profissional de tecnologia com atuação híbrida,\nfocado em entregar soluções completas\nque geram valor real aos projetos.",
      aboutPillar1: "Arquitetura Escalável",
      aboutPillar2: "Automação com IA",
      aboutPillar3: "DevOps & Cloud",
      aboutPillar4: "Desenvolvimento Fullstack",
      portfolioTitle: "PORTFÓLIO",
      portfolioDesc: "Explore minhas criações recentes e descubra como podemos transformar sua visão em realidade.",
      project1Title: "Vicky AI",
      project1Desc: "Plataforma de IA que constrói sistemas, APIs e sites WordPress do zero apenas com comandos de voz ou texto.",
      project2Title: "Mega PVC",
      project2Desc: "Maior fabricante de esquadrias de PVC do Rio. Site institucional otimizado com catálogo de produtos e foco em conversão.",
      project4Title: "IVE Tintas",
      project4Desc: "Representante oficial Lechler no RJ. Site focado em soluções de pintura de alto padrão para os setores náutico e industrial.",
      project5Title: "Certificado Digital Secovi-SP",
      project5Desc: "Plataforma de e-commerce e agendamento de certificados digitais para o mercado imobiliário.",
      project6Title: "InCyber - ISPE",
      project6Desc: "Plataforma de pós-graduação em Cibersegurança e IA. Site institucional focado em conversão.",
      ctaTitle: "Criar meu projeto",
      ctaDesc: "Vamos transformar sua ideia em realidade digital com tecnologia de ponta e design exclusivo.",
      ctaBtn: "COMEÇAR",
      ctaTag1: "Seu Projeto",
      ctaTag2: "Inovação",
      viewProject: "VIEW PROJECT",
      budgetBtn: "ORÇAMENTO",
      close: "FECHAR",
      menu: "MENU",
      rights: "Todos os direitos reservados."
    },
    EN: {
      greeting: "Hello. I am Vitor,",
      heroTitle1: "WEB DEVELOPER",
      heroTitle2: "DEVOPS",
      heroSubtitle: "& AI SPECIALIST",
      heroDesc: "Transforming processes into digital solutions — fullstack development, intelligent automations, and robust end-to-end infrastructure.",
      contactBtn: "CONTACT ME",
      experience: "+ Experience",
      expDesc: "Hybrid in Dev and Infra",
      cloud: "APIs & Cloud",
      cloudDesc: "RESTful & Linux/Windows",
      ia: "IA & LLMs",
      iaDesc: "Intelligent Automations",
      tech: "Modern Tech",
      techDesc: "React, Node & Next.js",
      servicesHeaderTitle: "SERVICES & SPECIALTIES",
      servicesHeaderDesc: "Complete solutions to elevate your digital business level.",
      servicesTitle1: "FULLSTACK DEVELOPMENT",
      servicesDesc1: "Modern and scalable applications with React, Node.js, Next.js, and cutting-edge frameworks.",
      servicesTitle2: "AI & AUTOMATIONS",
      servicesDesc2: "LLM integration and corporate workflow automation using Python and AI APIs.",
      servicesTitle3: "INFRASTRUCTURE & CLOUD",
      servicesDesc3: "Deployment and maintenance on Linux/Windows servers, ensuring stability and security.",
      servicesTitle4: "CUSTOM SYSTEMS",
      servicesDesc4: "Development of corporate systems, custom WordPress plugins, and themes.",
      trustedTitle: "HISTORY & EXPERIENCE",
      trustedDesc: "Participation in strategic projects in medium and large-sized companies.",
      aboutTitle: "UNION BETWEEN DEVELOPMENT, AUTOMATION, AND INFRASTRUCTURE",
      aboutHighlight: "I am a technology professional with a hybrid background, focused on delivering complete solutions that generate real value for projects.",
      aboutPillar1: "Scalable Architecture",
      aboutPillar2: "AI Automation",
      aboutPillar3: "DevOps & Cloud",
      aboutPillar4: "Fullstack Development",
      portfolioTitle: "PORTFOLIO",
      portfolioDesc: "Explore my recent creations and discover how we can turn your vision into reality.",
      project1Title: "Vicky AI",
      project1Desc: "AI platform that builds systems, APIs, and WordPress sites from scratch using voice or text commands.",
      project2Title: "Mega PVC",
      project2Desc: "Largest PVC frame manufacturer in Rio. Optimized institutional site with product catalog and conversion focus.",
      project4Title: "IVE Tintas",
      project4Desc: "Official Lechler representative in RJ. Site focused on high-standard painting solutions for nautical and industrial sectors.",
      project5Title: "Digital Certificate Secovi-SP",
      project5Desc: "E-commerce and scheduling platform for digital certificates for the real estate market.",
      project6Title: "InCyber - ISPE",
      project6Desc: "Postgraduate platform in Cybersecurity and AI. Conversion-focused institutional site.",
      ctaTitle: "Create my project",
      ctaDesc: "Let's turn your idea into digital reality with cutting-edge technology and exclusive design.",
      ctaBtn: "START",
      ctaTag1: "Your Project",
      ctaTag2: "Innovation",
      viewProject: "VIEW PROJECT",
      budgetBtn: "GET A QUOTE",
      close: "CLOSE",
      menu: "MENU",
      rights: "All rights reserved."
    },
    ES: {
      greeting: "Hola. Soy Vitor,",
      heroTitle1: "WEB DEVELOPER",
      heroTitle2: "DEVOPS",
      heroSubtitle: "& ESPECIALISTA EN IA",
      heroDesc: "Transformando procesos en soluciones digitales — desarrollo fullstack, automatizaciones inteligentes e infraestructura robusta de punta a punta.",
      contactBtn: "CONTÁCTAME",
      experience: "+ Experiencia",
      expDesc: "Híbrido en Dev e Infra",
      cloud: "APIs & Cloud",
      cloudDesc: "RESTful & Linux/Windows",
      ia: "IA & LLMs",
      iaDesc: "Automatizaciones Inteligentes",
      tech: "Modern Tech",
      techDesc: "React, Node & Next.js",
      servicesHeaderTitle: "SERVICIOS & ESPECIALIDADES",
      servicesHeaderDesc: "Soluciones completas para elevar el nivel de su negocio digital.",
      servicesTitle1: "DESARROLLO FULLSTACK",
      servicesDesc1: "Aplicaciones modernas e escalables con React, Node.js, Next.js y frameworks de vanguardia.",
      servicesTitle2: "IA & AUTOMATIZACIONES",
      servicesDesc2: "Integración de LLM y automatización de flujos de trabajo corporativos utilizando Python y APIs de IA.",
      servicesTitle3: "INFRAESTRUCTURA & CLOUD",
      servicesDesc3: "Implementación y mantenimiento en servidores Linux/Windows, garantizando estabilidad y seguridad.",
      servicesTitle4: "SISTEMAS A MEDIDA",
      servicesDesc4: "Desarrollo de sistemas corporativos, plugins y temas de WordPress personalizados.",
      trustedTitle: "HISTORIA & EXPERIENCIA",
      trustedDesc: "Participación en proyectos estratégicos en empresas de mediano y gran tamaño.",
      aboutTitle: "UNIÓN ENTRE DESARROLLO, AUTOMATIZACIÓN E INFRAESTRUCTURA",
      aboutHighlight: "Soy un profesional de la tecnología con una trayectoria híbrida, enfocado en entregar soluciones completas que generen valor real a los proyectos.",
      aboutPillar1: "Arquitectura Escalable",
      aboutPillar2: "Automatización con IA",
      aboutPillar3: "DevOps & Cloud",
      aboutPillar4: "Desarrollo Fullstack",
      portfolioTitle: "PORTAFOLIO",
      portfolioDesc: "Explora mis creaciones recientes y descubre cómo podemos transformar tu visión en realidad.",
      project1Title: "Vicky AI",
      project1Desc: "Plataforma de IA que construye sistemas, APIs y sitios WordPress desde cero usando comandos de voz o texto.",
      project2Title: "Mega PVC",
      project2Desc: "El mayor fabricante de marcos de PVC de Río. Sitio institucional optimizado con catálogo de produtos y enfoque en conversión.",
      project4Title: "IVE Tintas",
      project4Desc: "Representante oficial de Lechler en RJ. Sitio enfocado en soluciones de pintura de alto estándar para sectores náuticos e industriales.",
      project5Title: "Certificado Digital Secovi-SP",
      project5Desc: "Plataforma de comercio electrónico y programación de certificados digitales para el mercado inmobiliario.",
      project6Title: "InCyber - ISPE",
      project6Desc: "Plataforma de posgrado en Ciberseguridad e IA. Sitio institucional centrado en la conversión.",
      ctaTitle: "Crear mi projeto",
      ctaDesc: "Vamos a convertir tu idea en realidad digital con tecnología de punta y diseño exclusivo.",
      ctaBtn: "EMPEZAR",
      ctaTag1: "Tu Proyecto",
      ctaTag2: "Innovación",
      viewProject: "VIEW PROJECT",
      budgetBtn: "PRESUPUESTO",
      close: "CERRAR",
      menu: "MENÚ",
      rights: "Todos os direitos reservados."
    }
  };

  const t = translations[language];

  useEffect(() => {
    const handleScroll = () => {
      sectionRefs.current.forEach((ref) => {
        if (!ref) return;
        
        const rect = ref.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        const isHero = ref.classList.contains('hero');
        
        // Para a hero, opacidade 1 quando está no topo
        if (isHero) {
          const scrollTop = window.scrollY;
          const heroHeight = rect.height;
          
          // Se a hero está no topo ou acima do centro, opacidade total
          if (scrollTop <= heroHeight * 0.5 || rect.top >= 0) {
            ref.style.opacity = '1';
            ref.style.transform = 'scale(1)';
            return;
          }
        }
        
        // Calcula o centro da seção e o centro da viewport
        const sectionCenter = rect.top + rect.height / 2;
        const viewportCenter = windowHeight / 2;
        
        // Distância do centro da seção ao centro da tela
        const distanceFromCenter = Math.abs(sectionCenter - viewportCenter);
        
        // Define o alcance da animação (metade da altura da janela)
        const animationRange = windowHeight * 0.8;
        
        // Calcula o progresso (1 no centro, 0 fora do range)
        let progress = 1 - (distanceFromCenter / animationRange);
        progress = Math.max(0, Math.min(1, progress));
        
        // Aplica o easing para suavizar a curva de entrada/saída
        const easeProgress = Math.pow(progress, 2);
        
        // Define escalas customizadas
        const maxScale = 1.0; 
        const minScale = 0.75;
        
        const scale = minScale + ((maxScale - minScale) * easeProgress);
        // Para hero, opacidade mínima maior quando está no topo
        const minOpacity = isHero ? 1.0 : 0.15;
        const opacity = isHero ? 1.0 : (minOpacity + ((1.0 - minOpacity) * easeProgress));
        
        ref.style.transform = `scale(${scale})`;
        ref.style.opacity = `${opacity}`;
      });
    };

    window.addEventListener('scroll', handleScroll);
    handleScroll(); // Executa uma vez no início

    return () => window.removeEventListener('scroll', handleScroll);
  }, [loading]);

  useEffect(() => {
    // Simula carregamento inicial
    const timer = setTimeout(() => {
      setLoading(false);
    }, 1500);

    const handleMouseMove = (e: MouseEvent) => {
      const newPos = { x: e.clientX, y: e.clientY };
      currentMousePos.current = newPos;

      // Lógica do pingo do mouse parado
      if (mouseStillTimer.current) clearTimeout(mouseStillTimer.current);
      
      mouseStillTimer.current = setTimeout(() => {
        const xPercent = (currentMousePos.current.x / window.innerWidth) * 100;
        const yPercent = (currentMousePos.current.y / window.innerHeight) * 100;
        addRipple(xPercent, yPercent, 'drip');
      }, 5000); // 5 segundos parado
    };

    const handleWindowClick = (e: MouseEvent) => {
      const xPercent = (e.clientX / window.innerWidth) * 100;
      const yPercent = (e.clientY / window.innerHeight) * 100;
      addRipple(xPercent, yPercent, 'drip');
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('click', handleWindowClick);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('click', handleWindowClick);
      if (mouseStillTimer.current) clearTimeout(mouseStillTimer.current);
    };
  }, []);

  useEffect(() => {
    const controlHeader = () => {
      if (window.scrollY > lastScrollY && window.scrollY > 100) {
        setIsVisible(false);
      } else {
        setIsVisible(true);
      }
      setLastScrollY(window.scrollY);
    };

    window.addEventListener('scroll', controlHeader);
    return () => {
      window.removeEventListener('scroll', controlHeader);
    };
  }, [lastScrollY]);

  if (loading) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div className="portfolio-container">
      {/* Background Shapes */}
      <div className="bg-shapes">
        <div className="shape shape-1"></div>
        <div className="shape shape-2"></div>
        <div className="shape shape-3"></div>
        <div className="shape shape-4"></div>
        <div className="shape shape-5"></div>
        <div className="shape shape-6"></div>
        <div className="shape shape-7"></div>
        <div className="shape shape-8"></div>
        <div className="shape shape-9"></div>
        <div className="shape shape-10"></div>
        <div className="shape shape-11"></div>
        <div className="shape shape-12"></div>
        <div className="shape shape-13"></div>
        <div className="shape shape-14"></div>
        <div className="shape shape-15"></div>
        <div className="shape shape-16"></div>
        <div className="shape shape-17"></div>
          
          {/* Pontos Adicionais */}
          <div className="shape shape-dot dot-1"></div>
          <div className="shape shape-dot dot-2"></div>
          <div className="shape shape-dot dot-3"></div>
          <div className="shape shape-dot dot-4"></div>
          <div className="shape shape-dot dot-5"></div>
          
          {/* Water & Ink Ripples (Dynamic) */}
          {ripples.map(ripple => (
            <div 
              key={ripple.id} 
              className={`ripple ${ripple.type === 'drip' ? 'ink-drip' : ''}`}
              style={{ left: `${ripple.x}%`, top: `${ripple.y}%` }}
            >
              <span></span>
              <span></span>
            </div>
          ))}
        </div>

      {/* Header */}
      <header className={`header ${!isVisible ? 'header-hidden' : ''}`}>
        <div className="logo">
          <img src="/logo02.png" alt="" className="logo-img" />
          <span>VITOR GOMES</span>
        </div>
        <div className="menu-container">
          <div className="lang-selector" ref={langRef}>
            <button className="lang-btn" onClick={() => {
              const newLangOpen = !langOpen;
              setLangOpen(newLangOpen);
              if (newLangOpen) {
                setMenuOpen(false);
                // Fecha o chat via callback se necessário
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('closeVickyChat'));
                }
              }
            }}>
              <FontAwesomeIcon icon={faGlobe} />
              <span>{language}</span>
            </button>
            <div className={`lang-dropdown ${langOpen ? 'lang-visible' : ''}`}>
              <button onClick={() => { 
                setLanguage('PT'); 
                setLangOpen(false);
                localStorage.setItem('portfolio-language', 'PT');
              }}>Português</button>
              <button onClick={() => { 
                setLanguage('EN'); 
                setLangOpen(false);
                localStorage.setItem('portfolio-language', 'EN');
              }}>English</button>
              <button onClick={() => { 
                setLanguage('ES'); 
                setLangOpen(false);
                localStorage.setItem('portfolio-language', 'ES');
              }}>Español</button>
            </div>
          </div>

          <div className="menu-wrapper" ref={menuRef} style={{ display: 'flex', alignItems: 'center' }}>
            <button className="menu-btn" onClick={() => {
              const newMenuOpen = !menuOpen;
              setMenuOpen(newMenuOpen);
              if (newMenuOpen) {
                setLangOpen(false);
                // Fecha o chat via callback se necessário
                if (typeof window !== 'undefined') {
                  window.dispatchEvent(new CustomEvent('closeVickyChat'));
                }
              }
            }}>
              {menuOpen ? `${t.close} ✕` : `${t.menu} ☰`}
            </button>
            
            <div className={`dropdown-menu ${menuOpen ? 'menu-visible' : ''}`}>
              <a href="mailto:contact@vgomes.com.br" className="menu-item">
                <FontAwesomeIcon icon={faEnvelope} className="menu-icon" /> Email
              </a>
              <a href="https://wa.me/5511991703805" target="_blank" rel="noopener noreferrer" className="menu-item">
                <FontAwesomeIcon icon={faWhatsapp} className="menu-icon" /> WhatsApp
              </a>
              <a href="https://www.linkedin.com/in/vitor-gomes-de-oliveira-037691191/" target="_blank" rel="noopener noreferrer" className="menu-item">
                <FontAwesomeIcon icon={faLinkedin} className="menu-icon" /> LinkedIn
              </a>
              <a href="https://www.instagram.com/vgomes.ink/" target="_blank" rel="noopener noreferrer" className="menu-item">
                <FontAwesomeIcon icon={faInstagram} className="menu-icon" /> Instagram
              </a>
              <a href="https://github.com/vitorink" target="_blank" rel="noopener noreferrer" className="menu-item">
                <FontAwesomeIcon icon={faGithub} className="menu-icon" /> GitHub
              </a>
              <button 
                className="budget-btn" 
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.dispatchEvent(new CustomEvent('openVickyChat', {
                      detail: { initialMessage: language === 'PT' ? 'Gostaria de solicitar um orçamento' : language === 'EN' ? 'I would like to request a quote' : 'Me gustaría solicitar un presupuesto' }
                    }));
                  }
                }}
              >
                {t.budgetBtn}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="hero" ref={(el) => { sectionRefs.current[0] = el; }}>
        <div className="section-shape circle-top-right"></div>
        <div className="section-shape box-top-left"></div>
        <div className="hero-left">
          <p className="greeting">
            <Typewriter text={t.greeting} />
          </p>
          <h1 className="hero-title">
            <span className="gradient-text">{t.heroTitle1}</span> <br />
            <span className="gradient-text">{t.heroTitle2}</span> <br />
            <span className="hero-subtitle">{t.heroSubtitle}</span>
          </h1>
          <p className="hero-description">
            {t.heroDesc}
          </p>
          <button 
            className="contact-btn contact-btn-desktop" 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('openVickyChat', {
                  detail: { initialMessage: language === 'PT' ? 'Olá, gostaria de falar com você' : language === 'EN' ? 'Hello, I would like to talk to you' : 'Hola, me gustaría hablar contigo' }
                }));
              }
            }}
          >
            {t.contactBtn}
          </button>
        </div>

        <div className="hero-center">
          <PaintReveal 
            colorSrc="https://vgomes.com.br/wp-content/uploads/2026/01/fotoprincipal.png" 
            bwSrc="https://vgomes.com.br/wp-content/uploads/2026/01/fotoprincipal2.png" 
          />
        </div>

        <div className="contact-btn-wrapper">
          <button 
            className="contact-btn contact-btn-mobile" 
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('openVickyChat', {
                  detail: { initialMessage: language === 'PT' ? 'Olá, gostaria de falar com você' : language === 'EN' ? 'Hello, I would like to talk to you' : 'Hola, me gustaría hablar contigo' }
                }));
              }
            }}
          >
            {t.contactBtn}
          </button>
        </div>

        <div className="hero-right">
          <div className="stat-item">
            <h3><StepRevealText text={t.experience} delay={200} /></h3>
            <p><StepRevealText text={t.expDesc} delay={280} /></p>
          </div>
          <div className="stat-item">
            <h3><StepRevealText text={t.cloud} delay={480} /></h3>
            <p><StepRevealText text={t.cloudDesc} delay={560} /></p>
          </div>
          <div className="stat-item">
            <h3><StepRevealText text={t.ia} delay={760} /></h3>
            <p><StepRevealText text={t.iaDesc} delay={840} /></p>
          </div>
          <div className="stat-item">
            <h3><StepRevealText text={t.tech} delay={1040} /></h3>
            <p><StepRevealText text={t.techDesc} delay={1120} /></p>
          </div>
        </div>
      </section>

      {/* Services Row */}
      <section className="services" ref={(el) => { sectionRefs.current[1] = el; }}>
        <div className="section-content">
          <div className="services-header">
            <ScrollRevealText text={t.servicesHeaderTitle} isHeader={true} />
            <ScrollRevealText text={t.servicesHeaderDesc} />
          </div>
          <div className="services-grid">
            <div className="services-grid-track">
              <div className="service-item">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faCode} />
                </div>
                <h4>{t.servicesTitle1}</h4>
                <p>{t.servicesDesc1}</p>
              </div>
              <div className="service-item">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faRobot} />
                </div>
                <h4>{t.servicesTitle2}</h4>
                <p>{t.servicesDesc2}</p>
              </div>
              <div className="service-item">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faServer} />
                </div>
                <h4>{t.servicesTitle3}</h4>
                <p>{t.servicesDesc3}</p>
              </div>
              <div className="service-item">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faLayerGroup} />
                </div>
                <h4>{t.servicesTitle4}</h4>
                <p>{t.servicesDesc4}</p>
              </div>
              {/* Duplicação para animação infinita no mobile */}
              <div className="service-item service-item-duplicate">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faCode} />
                </div>
                <h4>{t.servicesTitle1}</h4>
                <p>{t.servicesDesc1}</p>
              </div>
              <div className="service-item service-item-duplicate">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faRobot} />
                </div>
                <h4>{t.servicesTitle2}</h4>
                <p>{t.servicesDesc2}</p>
              </div>
              <div className="service-item service-item-duplicate">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faServer} />
                </div>
                <h4>{t.servicesTitle3}</h4>
                <p>{t.servicesDesc3}</p>
              </div>
              <div className="service-item service-item-duplicate">
                <div className="service-icon">
                  <FontAwesomeIcon icon={faLayerGroup} />
                </div>
                <h4>{t.servicesTitle4}</h4>
                <p>{t.servicesDesc4}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trusted By */}
      <section className="trusted" ref={(el) => { sectionRefs.current[2] = el; }}>
        <div className="section-content">
          <div className="section-shape circle-middle-left"></div>
          <div className="trusted-header">
            <ScrollRevealText text={t.trustedTitle} isHeader={true} />
            <ScrollRevealText text={t.trustedDesc} />
          </div>
          <div className="logo-grid">
            <div className="logo-grid-track">
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/php" alt="PHP" /> PHP
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/javascript" alt="JS" /> JavaScript
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/react" alt="React" /> React
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/nodedotjs" alt="Node.js" /> Node.js
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/nextdotjs" alt="Next.js" /> Next.js
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/python" alt="Python" /> Python
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/wordpress" alt="WordPress" /> WordPress
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/docker" alt="Docker" /> Docker/DevOps
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/linux" alt="Linux" /> Linux
              </div>
              <div className="logo-item">
                <img src="https://cdn.simpleicons.org/postman" alt="APIs" /> RESTful APIs
              </div>
              {/* Duplicação para efeito infinito no carrossel mobile */}
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/php" alt="PHP" /> PHP
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/javascript" alt="JS" /> JavaScript
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/react" alt="React" /> React
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/nodedotjs" alt="Node.js" /> Node.js
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/nextdotjs" alt="Next.js" /> Next.js
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/python" alt="Python" /> Python
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/wordpress" alt="WordPress" /> WordPress
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/docker" alt="Docker" /> Docker/DevOps
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/linux" alt="Linux" /> Linux
              </div>
              <div className="logo-item logo-item-duplicate">
                <img src="https://cdn.simpleicons.org/postman" alt="APIs" /> RESTful APIs
              </div>
            </div>
          </div>

          {/* Partners Carousel */}
          <div className="partners-carousel-container">
            <div className="partners-carousel-track">
              {[
                { name: 'Secovi', src: '/partners/secovi.png' },
                { name: 'Mega PVC', src: '/partners/megapvc.png' },
                { name: 'Ive Tintas', src: '/partners/ivetintas.png' },
                { name: 'Datline', src: '/partners/datline.png' },
                { name: 'ISPE', src: '/partners/ispe.png' },
                { name: 'Rio Esquadrias', src: '/partners/rioesquadrias.png' },
              ].concat([
                { name: 'Secovi', src: '/partners/secovi.png' },
                { name: 'Mega PVC', src: '/partners/megapvc.png' },
                { name: 'Ive Tintas', src: '/partners/ivetintas.png' },
                { name: 'Datline', src: '/partners/datline.png' },
                { name: 'ISPE', src: '/partners/ispe.png' },
                { name: 'Rio Esquadrias', src: '/partners/rioesquadrias.png' },
              ]).map((partner, index) => (
                <div key={index} className="partner-item">
                  <img src={partner.src} alt={partner.name} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* About Section */}
      <section className="about-detailed" ref={(el) => { sectionRefs.current[3] = el; }}>
        <div className="section-content">
          <div className="section-shape box-middle-right"></div>
          <div className="about-container">
            <div className="about-detailed-header">
              <ScrollRevealText text={t.aboutTitle} isHeader={true} />
              <div className="highlight-text">
                <ScrollRevealText text={t.aboutHighlight} />
              </div>
            </div>

            <div className="about-footer">
              <div className="about-pillars">
                <div className="pillar-item">
                  <span className="pillar-number">01</span>
                  <span className="pillar-text">{t.aboutPillar1}</span>
                </div>
                <div className="pillar-item">
                  <span className="pillar-number">02</span>
                  <span className="pillar-text">{t.aboutPillar2}</span>
                </div>
                <div className="pillar-item">
                  <span className="pillar-number">03</span>
                  <span className="pillar-text">{t.aboutPillar3}</span>
                </div>
                <div className="pillar-item">
                  <span className="pillar-number">04</span>
                  <span className="pillar-text">{t.aboutPillar4}</span>
                </div>
              </div>

              <div className="about-signature">
                <span className="sig-name">Vitor Gomes</span>
                <span className="sig-title">Fullstack Engineer & AI Specialist</span>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          <p>&copy; {new Date().getFullYear()} VITOR GOMES. {t.rights}</p>
          <div className="footer-links">
            <a href="mailto:contact@vgomes.com.br">Email</a>
            <a href="https://www.linkedin.com/in/vitor-gomes-de-oliveira-037691191/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
            <a href="https://github.com/vitorink" target="_blank" rel="noopener noreferrer">GitHub</a>
          </div>
        </div>
      </footer>
      <VickyChat language={language} />
    </div>
  );
}

export default App;
