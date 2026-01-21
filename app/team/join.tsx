import { useState } from 'react';
import { StyleSheet, Text, View, TextInput, Pressable, ActivityIndicator, Alert, ScrollView, Platform } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '../../constants/Colors';
import { supabase } from '../../lib/supabase';
import { ResponsiveContainer } from '../../components/ResponsiveContainer';
import { AppHeader } from '../../components/AppHeader';

import { useTheme } from '../../context/ThemeContext';

export default function JoinTeamScreen() {
    const [code, setCode] = useState('');
    const [loading, setLoading] = useState(false);
    const { theme, colors } = useTheme();

    const handleJoin = async () => {
        if (!code || code.length < 3) {
            Alert.alert('Código inválido', 'Digite o código do time corretamente.');
            return;
        }

        setLoading(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) throw new Error('Usuário não autenticado');

            // 1. Find Group by Code
            const { data: groupData, error: groupError } = await supabase
                .from('groups')
                .select('id, name')
                .eq('code', code.trim().toUpperCase()) // Ensure uppercase comparison if codes are upper
                .single();

            if (groupError || !groupData) {
                Alert.alert('Time não encontrado', 'Verifique o código e tente novamente.');
                setLoading(false);
                return;
            }

            // 2. Check if already member
            const { data: existingMember } = await supabase
                .from('group_members')
                .select('id')
                .eq('group_id', groupData.id)
                .eq('user_id', user.id)
                .single();

            if (existingMember) {
                Alert.alert('Você já está neste time!', `Redirecionando para ${groupData.name}...`);
                router.replace(`/team/${groupData.id}`);
                return;
            }

            // 3. Join Group
            const { error: joinError } = await supabase
                .from('group_members')
                .insert({
                    group_id: groupData.id,
                    user_id: user.id,
                    role: 'member'
                });

            if (joinError) throw joinError;

            Alert.alert('Sucesso!', `Bem-vindo ao ${groupData.name}!`);
            router.replace(`/team/${groupData.id}`);

        } catch (error: any) {
            Alert.alert('Erro ao entrar', error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
            <View style={{ flex: 1 }}>
                <AppHeader
                    title="ENTRAR NO TIME"
                    showBack={true}
                />
                <ResponsiveContainer>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={Platform.OS === 'web'}>
                        <View style={styles.heroSection}>
                            <View style={styles.heroBadge}>
                                <Text style={styles.heroIcon}>🤝</Text>
                            </View>
                            <View>
                                <Text style={[styles.heroTitle, { color: colors.text }]}>Entrar em Time</Text>
                                <Text style={[styles.heroSubtitle, { color: colors.subText }]}>Junte-se à diversão</Text>
                            </View>
                        </View>

                        <View style={styles.formCard}>
                            <View style={styles.inputStack}>
                                <View style={styles.inputGroup}>
                                    <Text style={styles.inputLabel}>CÓDIGO DE ACESSO</Text>
                                    <View style={styles.inputWrapper}>
                                        <TextInput
                                            style={styles.codeInput}
                                            placeholder="ABC-123"
                                            placeholderTextColor="rgba(255,255,255,0.1)"
                                            value={code}
                                            onChangeText={text => setCode(text.toUpperCase())}
                                            maxLength={10}
                                            autoCapitalize="characters"
                                            textAlign="center"
                                        />
                                    </View>
                                </View>
                            </View>

                            <Text style={styles.hintText}>
                                Peça o código exclusivo de 6 dígitos para o capitão ou dono do time.
                            </Text>

                            <Pressable
                                style={[styles.mainButton, loading && styles.buttonDisabled]}
                                onPress={handleJoin}
                                disabled={loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#000" />
                                ) : (
                                    <Text style={styles.mainButtonText}>ENTRAR NO TIME</Text>
                                )}
                            </Pressable>
                        </View>
                    </ScrollView>
                </ResponsiveContainer>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    content: {
        padding: 24,
        paddingTop: 32,
        maxWidth: 600,
        width: '100%',
        alignSelf: 'center',
    },
    heroSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 20,
        marginBottom: 32,
    },
    heroBadge: {
        width: 64,
        height: 64,
        borderRadius: 22,
        backgroundColor: Colors.brand.gold,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    heroIcon: {
        fontSize: 30,
    },
    heroTitle: {
        fontSize: 28,
        fontWeight: '900',
        letterSpacing: -0.5,
        marginBottom: 4,
    },
    heroSubtitle: {
        fontSize: 14,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
        opacity: 0.6,
    },
    formCard: {
        backgroundColor: Colors.brand.purple,
        borderRadius: 32,
        padding: 24,
        borderWidth: 1.5,
        borderColor: 'rgba(255,215,0,0.15)',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.4,
        shadowRadius: 20,
        elevation: 10,
    },
    inputStack: {
        gap: 20,
        marginBottom: 20,
    },
    inputGroup: {
        gap: 10,
        alignItems: 'center',
    },
    inputLabel: {
        color: 'rgba(255,255,255,0.4)',
        fontSize: 10,
        fontWeight: '900',
        letterSpacing: 2,
    },
    inputWrapper: {
        width: '100%',
        backgroundColor: 'rgba(0,0,0,0.2)',
        borderRadius: 20,
        paddingHorizontal: 16,
        borderWidth: 1.5,
        borderColor: Colors.brand.gold,
    },
    codeInput: {
        height: 80,
        color: '#fff',
        fontSize: 36,
        fontWeight: '900',
        letterSpacing: 6,
    },
    hintText: {
        color: 'rgba(255,255,255,0.3)',
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 32,
        lineHeight: 18,
    },
    mainButton: {
        width: '100%',
        backgroundColor: Colors.brand.gold,
        height: 64,
        borderRadius: 20,
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: Colors.brand.gold,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 6,
    },
    buttonDisabled: {
        opacity: 0.6,
    },
    mainButtonText: {
        color: '#000',
        fontSize: 17,
        fontWeight: '900',
        letterSpacing: 1,
    },
});
