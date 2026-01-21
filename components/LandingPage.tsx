import React from 'react';
import { StyleSheet, Text, View, ScrollView, Image, Platform, Dimensions, ImageStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors } from '../constants/Colors';
import { LoginForm } from './LoginForm';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const { width, height } = Dimensions.get('window');
const isWeb = Platform.OS === 'web';

export function LandingPage() {
    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
            <LinearGradient
                colors={[Colors.brand.green, '#2c154a']}
                style={styles.hero}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={styles.heroContent}>
                    <View style={styles.heroLeft}>
                        <Image
                            source={require('../assets/logo.png')}
                            style={styles.logo as ImageStyle}
                            resizeMode="contain"
                        />
                        <Text style={styles.headline}>
                            ROOL<Text style={styles.highlight}>PLAY</Text>
                        </Text>
                        <Text style={styles.tagline}>
                            Monte seu time com inteligência e jogue como um profissional.
                        </Text>
                        <Text style={styles.description}>
                            O RollPlay é a plataforma para jogadores de futebol, futsal e fut7.
                            Utilizamos um sistema de pontos dinâmico para equilibrar times de forma justa,
                            baseado na sua performance real em campo.
                        </Text>

                        <View style={styles.featuresGrid}>
                            <FeatureItem
                                icon="account-group"
                                title="Times Equilibrados"
                                desc="Algoritmo inteligente que monta times parelhos."
                            />
                            <FeatureItem
                                icon="chart-line"
                                title="Estatísticas Reais"
                                desc="Gols, assistências e fair play contam pontos."
                            />
                            <FeatureItem
                                icon="trophy"
                                title="Ligas Amadoras"
                                desc="Organize competições e acompanhe o ranking."
                            />
                            <FeatureItem
                                icon="shield-check"
                                title="Fair Play"
                                desc="Sua conduta em campo é recompensada."
                            />
                        </View>
                    </View>

                    <View style={styles.heroRight}>
                        <View style={styles.glassContainer}>
                            <LoginForm />
                        </View>
                    </View>
                </View>
            </LinearGradient>

            <View style={styles.infoSection}>
                <Text style={styles.sectionTitle}>Como funciona o sistema de pontos?</Text>
                <Text style={styles.sectionText}>
                    No RollPlay, cada ação conta. Nosso sistema avalia diversos atributos para definir sua pontuação:
                </Text>
                <View style={styles.attributesContainer}>
                    <Attribute tag="Gols" color="#4CD964" />
                    <Attribute tag="Assistências" color="#FFD700" />
                    <Attribute tag="Defesas" color="#5AC8FA" />
                    <Attribute tag="Passes" color="#FF9500" />
                    <Attribute tag="Dribles" color="#AF52DE" />
                    <Attribute tag="Fair Play" color="#FF2D55" />
                </View>
            </View>

            <View style={styles.footer}>
                <Text style={styles.footerText}>© 2026 RollPlay. Todos os direitos reservados.</Text>
            </View>
        </ScrollView>
    );
}

function FeatureItem({ icon, title, desc }: { icon: any, title: string, desc: string }) {
    return (
        <View style={styles.featureItem}>
            <View style={styles.iconContainer}>
                <MaterialCommunityIcons name={icon} size={24} color={Colors.brand.gold} />
            </View>
            <View style={styles.featureTextContainer}>
                <Text style={styles.featureTitle}>{title}</Text>
                <Text style={styles.featureDesc}>{desc}</Text>
            </View>
        </View>
    );
}

function Attribute({ tag, color }: { tag: string, color: string }) {
    return (
        <View style={[styles.attributeBadge, { borderColor: color }]}>
            <Text style={[styles.attributeText, { color }]}>{tag}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.brand.green,
    },
    scrollContent: {
        flexGrow: 1,
    },
    hero: {
        minHeight: isWeb ? height : 800,
        padding: isWeb ? 64 : 32,
        justifyContent: 'center',
        alignItems: 'center',
    },
    heroContent: {
        width: '100%',
        maxWidth: 1200,
        flexDirection: isWeb && width > 900 ? 'row' : 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 64,
    },
    heroLeft: {
        flex: 1,
        alignItems: isWeb && width > 900 ? 'flex-start' : 'center',
    },
    heroRight: {
        width: '100%',
        maxWidth: 450,
    },
    glassContainer: {
        backgroundColor: 'rgba(0, 0, 0, 0.2)',
        borderRadius: 24,
        padding: 8,
        ...Platform.select({
            web: {
                backdropFilter: 'blur(20px)',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            } as any,
        }),
    },
    logo: {
        width: 100,
        height: 100,
        marginBottom: 24,
        borderRadius: 50,
        borderWidth: 2,
        borderColor: Colors.brand.gold,
    },
    headline: {
        fontSize: isWeb ? 64 : 42,
        fontWeight: '900',
        color: '#fff',
        textAlign: isWeb && width > 900 ? 'left' : 'center',
        letterSpacing: -2,
        marginBottom: 16,
        lineHeight: isWeb ? 72 : 48,
    },
    highlight: {
        color: Colors.brand.gold,
    },
    tagline: {
        fontSize: 28,
        fontWeight: '600',
        color: Colors.brand.gold,
        textAlign: isWeb && width > 900 ? 'left' : 'center',
        marginBottom: 24,
        maxWidth: 600,
    },
    description: {
        fontSize: 18,
        color: 'rgba(255,255,255,0.8)',
        textAlign: isWeb && width > 900 ? 'left' : 'center',
        lineHeight: 28,
        marginBottom: 48,
        maxWidth: 600,
    },
    featuresGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 32,
        justifyContent: isWeb && width > 900 ? 'flex-start' : 'center',
    },
    featureItem: {
        flexDirection: 'row',
        alignItems: 'center',
        width: isWeb && width > 1100 ? '45%' : '100%',
        gap: 16,
    },
    iconContainer: {
        width: 48,
        height: 48,
        borderRadius: 14,
        backgroundColor: 'rgba(255,215,0,0.15)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,215,0,0.3)',
    },
    featureTextContainer: {
        flex: 1,
    },
    featureTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    featureDesc: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 14,
        lineHeight: 20,
    },
    infoSection: {
        paddingVertical: 80,
        paddingHorizontal: 32,
        backgroundColor: '#fff',
        alignItems: 'center',
    },
    sectionTitle: {
        fontSize: 40,
        fontWeight: '900',
        color: Colors.brand.green,
        marginBottom: 24,
        textAlign: 'center',
        letterSpacing: -1,
    },
    sectionText: {
        fontSize: 20,
        color: '#444',
        textAlign: 'center',
        marginBottom: 56,
        maxWidth: 800,
        lineHeight: 30,
    },
    attributesContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 20,
    },
    attributeBadge: {
        paddingHorizontal: 24,
        paddingVertical: 12,
        borderRadius: 32,
        borderWidth: 2,
        backgroundColor: '#fff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    attributeText: {
        fontSize: 18,
        fontWeight: '800',
    },
    footer: {
        padding: 40,
        backgroundColor: Colors.brand.green,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255,255,255,0.1)',
        alignItems: 'center',
    },
    footerText: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 14,
        fontWeight: '500',
    },
});
